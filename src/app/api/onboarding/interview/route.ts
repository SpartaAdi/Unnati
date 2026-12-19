import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import {
  getLowestPillars,
  MAX_DIAGNOSTIC_QUESTIONS,
  MIN_DIAGNOSTIC_QUESTIONS,
  TARGET_DIAGNOSTIC_QUESTIONS,
} from "@/lib/onboarding/constants";
import {
  GEMINI_MODEL,
  getGeminiClient,
  missingGeminiKeyMessage,
} from "@/lib/onboarding/gemini";
import {
  sanitizeHistory,
  sanitizeHrcmScores,
  sanitizeStringArray,
} from "@/lib/onboarding/validation";

const INTERVIEW_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    question: {
      type: Type.STRING,
      description:
        "A single, sharp, empathetic diagnostic question (1-2 sentences max, plain text, no bullet lists).",
    },
    focusArea: {
      type: Type.STRING,
      description:
        "Short 1-3 word label naming the specific lowest HRCM pillar or friction chip this question probes.",
    },
    done: {
      type: Type.BOOLEAN,
      description:
        "True ONLY when you already have enough deep signal to synthesize root beliefs and blind spots (never before 6 user answers).",
    },
  },
  required: ["question", "focusArea", "done"],
};

export async function POST(request: Request) {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 },
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ai = getGeminiClient();
  if (!ai) {
    return NextResponse.json(
      { error: missingGeminiKeyMessage() },
      { status: 503 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const hrcmScores = sanitizeHrcmScores(body.hrcmScores);
  const frictionChips = sanitizeStringArray(body.frictionChips, 10);
  const context = String(body.context ?? "").trim().slice(0, 800);
  const history = sanitizeHistory(body.history);
  const userAnswersCount = history.filter((m) => m.role === "user").length;

  // Hard cap at MAX_DIAGNOSTIC_QUESTIONS (8 answers).
  if (userAnswersCount >= MAX_DIAGNOSTIC_QUESTIONS) {
    return NextResponse.json({
      question: "",
      focusArea: "Complete",
      done: true,
      questionNumber: MAX_DIAGNOSTIC_QUESTIONS,
      targetTotal: MAX_DIAGNOSTIC_QUESTIONS,
    });
  }

  const lowestPillars = getLowestPillars(hrcmScores);
  const lowestSummary = lowestPillars
    .map((p) => `${p.label} (${hrcmScores[p.key]}/10)`)
    .join(", ");

  const transcript = history
    .map((m) => `${m.role === "assistant" ? "Interviewer" : "User"}: ${m.content}`)
    .join("\n");

  const nextQuestionNumber = userAnswersCount + 1;
  const canFinish = userAnswersCount >= MIN_DIAGNOSTIC_QUESTIONS;

  const systemInstruction = `You are a razor-sharp, warm emotional mastery diagnostician running a brief adaptive onboarding interview (6 to 8 questions total, one question at a time).

STRICT SCOPE RULES:
- Probe ONLY these lowest HRCM pillar(s): ${lowestSummary}.
- Probe ONLY these selected friction chip(s): ${frictionChips.length ? frictionChips.join(", ") : "none selected — stay strictly on the lowest pillar(s)"}.
- Do NOT ask generic wellness questions or ask about high-scoring pillars unless directly sabotaged by the lowest pillar/chips.
- Each question must dig one layer deeper toward hidden limiting beliefs, emotional payoffs, avoidance loops, or blind spots.
- Reference concrete wording from the user's previous answer when available.
- Keep it concise: max 2 crisp sentences, direct, human, non-judgmental. Never lecture or give advice yet.
- Never repeat an angle already asked.
- Current progress: ${userAnswersCount} user answers received. You are preparing question ${nextQuestionNumber} (target ~${TARGET_DIAGNOSTIC_QUESTIONS}, hard max ${MAX_DIAGNOSTIC_QUESTIONS}).
- ${
    canFinish
      ? "You may set done=true ONLY if you already have clear evidence of core patterns, limiting beliefs, and blind spots. Otherwise ask one final surgical question with done=false."
      : `You MUST set done=false and ask question ${nextQuestionNumber}.`
  }`;

  const userPrompt = `Baseline HRCM (0-10): Health=${hrcmScores.health}, Relationships=${hrcmScores.relationships}, Career=${hrcmScores.career}, Money=${hrcmScores.money}.
Focused lowest pillar(s): ${lowestSummary}.
Selected friction chips: ${frictionChips.join(", ") || "None"}.
Optional 30-day pattern context: ${context || "None provided."}

Conversation so far:
${transcript || "(No messages yet — ask the opening diagnostic question.)"}

Return strict JSON with question, focusArea, and done.`;

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: userPrompt,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: INTERVIEW_SCHEMA,
        temperature: 0.65,
      },
    });

    const rawText = response.text;
    if (!rawText) {
      throw new Error("Empty response from Gemini.");
    }

    const parsed = JSON.parse(rawText) as {
      question?: string;
      focusArea?: string;
      done?: boolean;
    };

    const done = canFinish && Boolean(parsed.done);
    const targetTotal =
      done
        ? userAnswersCount
        : nextQuestionNumber > TARGET_DIAGNOSTIC_QUESTIONS
          ? MAX_DIAGNOSTIC_QUESTIONS
          : TARGET_DIAGNOSTIC_QUESTIONS;

    return NextResponse.json({
      question: done ? "" : String(parsed.question ?? "").trim(),
      focusArea: String(
        parsed.focusArea ?? lowestPillars[0].label,
      ).trim(),
      done,
      questionNumber: nextQuestionNumber,
      targetTotal,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to generate question.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
