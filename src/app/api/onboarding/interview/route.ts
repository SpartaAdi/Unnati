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
  generateStructuredJson,
  getGeminiClient,
  missingGeminiKeyMessage,
} from "@/lib/gemini";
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
        "A single sharp, warm follow-up question (1-2 sentences max, plain English, zero jargon).",
    },
    focusArea: {
      type: Type.STRING,
      description:
        "Short 1-3 word label naming the lowest pillar or friction chip this question probes.",
    },
    done: {
      type: Type.BOOLEAN,
      description:
        "True ONLY when you have enough signal to build their plan (never before 6 user answers).",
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

  if (!getGeminiClient()) {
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
  const context = String(body.context ?? "").trim().slice(0, 600);
  const history = sanitizeHistory(body.history);
  const userAnswersCount = history.filter((m) => m.role === "user").length;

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

  // Send the FULL Q&A transcript so far so Gemini probes one layer deeper on exact phrases.
  const fullTranscript = history
    .map(
      (m, idx) =>
        `${idx + 1}. ${m.role === "assistant" ? "Q" : "A"}${m.focusArea ? ` [${m.focusArea}]` : ""}: ${m.content}`,
    )
    .join("\n");
  const askedFocusAreas = history
    .filter((m) => m.role === "assistant" && m.focusArea)
    .map((m) => m.focusArea)
    .join(", ");

  const nextQuestionNumber = userAnswersCount + 1;
  const canFinish = userAnswersCount >= MIN_DIAGNOSTIC_QUESTIONS;

  const taskInstruction = `You are a sharp, warm emotional clarity coach running a brief baseline interview (6 to 8 questions total, one at a time).
- Probe ONLY these lowest life pillar(s): ${lowestSummary}.
- Probe ONLY these selected friction chip(s): ${frictionChips.length ? frictionChips.join(", ") : "none — stay on lowest pillar(s)"}.
- Never repeat topics already asked: ${askedFocusAreas || "none yet"}.
- ${userAnswersCount > 0 ? "CRITICAL: Reference a specific phrase or situation from the user's previous answer and probe one layer deeper into the trigger, emotional habit, or root belief behind it. Never ask generic template questions." : "Ask a sharp, grounded opening question anchored directly to their lowest pillar(s) and 30-day context."}
- Ask ONE crisp plain-English question (max 2 sentences). Zero lectures or advice yet.
- ${canFinish ? "You may set done=true if you have clear signal." : `Set done=false and ask question ${nextQuestionNumber}.`}`;

  const prompt = `Scores(0-10): H=${hrcmScores.health}, R=${hrcmScores.relationships}, C=${hrcmScores.career}, M=${hrcmScores.money}.
Focus: ${lowestSummary}. Friction: ${frictionChips.join(", ") || "None"}.
30-day context: ${context || "None"}.
Full Q&A transcript so far:
${fullTranscript || "(Opening question — no answers yet)"}
Answers received: ${userAnswersCount}. Return JSON { question, focusArea, done }.`;

  try {
    const { data: parsed } = await generateStructuredJson<{
      question?: string;
      focusArea?: string;
      done?: boolean;
    }>({
      task: "onboarding_interview",
      prompt,
      schema: INTERVIEW_SCHEMA,
      taskInstruction,
      temperature: 0.6,
      maxOutputTokens: 350,
      supabase,
      userId: user.id,
    });

    const done = canFinish && Boolean(parsed.done);
    const targetTotal = done
      ? userAnswersCount
      : nextQuestionNumber > TARGET_DIAGNOSTIC_QUESTIONS
        ? MAX_DIAGNOSTIC_QUESTIONS
        : TARGET_DIAGNOSTIC_QUESTIONS;

    return NextResponse.json({
      question: done ? "" : String(parsed.question ?? "").trim(),
      focusArea: String(parsed.focusArea ?? lowestPillars[0].label).trim(),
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
