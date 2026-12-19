import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import {
  getLowestPillars,
  type DossierSynthesis,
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

const SYNTHESIS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    strengths: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "3 to 4 concrete, evidence-backed emotional/behavioral strengths.",
    },
    top_patterns: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "EXACTLY 3 sharp, specific patterns holding the user back.",
    },
    root_beliefs: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "2 to 4 underlying root limiting beliefs uncovered by the interview.",
    },
    blind_spots: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "2 to 4 candid, compassionate blind spots the user may rationalize or miss.",
    },
    active_pillar: {
      type: Type.STRING,
      enum: ["Health", "Relationships", "Career", "Money"],
      description: "Single recommended 30-day sprint pillar.",
    },
    rfba_map: {
      type: Type.OBJECT,
      properties: {
        result: {
          type: Type.STRING,
          description: "Concrete, measurable 30-day Result for the active sprint pillar.",
        },
        old_feelings: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "2 to 4 recurring old emotional states driving friction.",
        },
        new_feelings: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "2 to 4 target regulated emotional states to cultivate.",
        },
        old_beliefs: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "2 to 3 old limiting beliefs keeping the loop alive.",
        },
        new_beliefs: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "2 to 3 grounded replacement beliefs supported by action.",
        },
        daily_actions: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "3 small, thumb-friendly daily actions taking under 10 minutes each.",
        },
        health_maintenance: {
          type: Type.STRING,
          description:
            "A clear rule to maintain the Health baseline during the 30-day sprint (sleep, movement, or nervous system floor).",
        },
      },
      required: [
        "result",
        "old_feelings",
        "new_feelings",
        "old_beliefs",
        "new_beliefs",
        "daily_actions",
        "health_maintenance",
      ],
    },
  },
  required: [
    "strengths",
    "top_patterns",
    "root_beliefs",
    "blind_spots",
    "active_pillar",
    "rfba_map",
  ],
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

  const lowestPillars = getLowestPillars(hrcmScores);
  const transcript = history
    .map((m) => `${m.role === "assistant" ? "Interviewer" : "User"}: ${m.content}`)
    .join("\n");

  const systemInstruction = `You synthesize a sharp, grounded personal Emotional Mastery Baseline Dossier and a single 30-day sprint RFBA Map (Result, Feelings, Beliefs, Actions).

RULES:
- Ground every claim strictly in the user's HRCM scores, friction chips, context, and interview answers. No generic self-help clichés.
- top_patterns must contain EXACTLY 3 crisp patterns holding the user back.
- Choose ONE active_pillar for the next 30 days (prioritize the lowest-leverage bottleneck pillar; if Health is critically low <=4, prioritize Health; otherwise pick the highest-leverage lowest pillar and always include a non-negotiable Health baseline maintenance rule in rfba_map.health_maintenance).
- Daily actions must be small, observable, realistic daily reps.
- Keep language concise, mobile-readable, honest, and empowering.`;

  const userPrompt = `HRCM Baseline (0-10): Health=${hrcmScores.health}, Relationships=${hrcmScores.relationships}, Career=${hrcmScores.career}, Money=${hrcmScores.money}.
Lowest pillar focus: ${lowestPillars.map((p) => `${p.label} (${hrcmScores[p.key]}/10)`).join(", ")}.
Selected friction chips: ${frictionChips.join(", ") || "None"}.
30-day pattern context: ${context || "None provided."}

Diagnostic interview transcript:
${transcript}

Generate the strict JSON dossier and 30-day RFBA map.`;

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: userPrompt,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: SYNTHESIS_SCHEMA,
        temperature: 0.4,
      },
    });

    const rawText = response.text;
    if (!rawText) {
      throw new Error("Empty synthesis response from Gemini.");
    }

    const synthesis = JSON.parse(rawText) as DossierSynthesis;

    const { data: existingProfile } = await supabase
      .from("user_profiles")
      .select("version")
      .eq("id", user.id)
      .maybeSingle();

    const nextVersion = existingProfile
      ? Math.max(1, (existingProfile.version ?? 0) + (body.isRetake ? 1 : 0))
      : 1;

    const { data: savedProfile, error: upsertError } = await supabase
      .from("user_profiles")
      .upsert(
        {
          id: user.id,
          version: nextVersion,
          hrcm_scores: hrcmScores,
          friction_chips: frictionChips,
          sprint_context: context || null,
          strengths: synthesis.strengths.slice(0, 6),
          top_patterns: synthesis.top_patterns.slice(0, 3),
          root_beliefs: synthesis.root_beliefs.slice(0, 5),
          blind_spots: synthesis.blind_spots.slice(0, 5),
          active_pillar: synthesis.active_pillar,
          rfba_map: synthesis.rfba_map,
          onboarding_completed_at: new Date().toISOString(),
        },
        { onConflict: "id" },
      )
      .select("*")
      .single();

    if (upsertError) {
      return NextResponse.json({ error: upsertError.message }, { status: 500 });
    }

    return NextResponse.json({ profile: savedProfile });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to synthesize dossier.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
