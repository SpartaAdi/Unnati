import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import {
  getLowestPillars,
  type DossierSynthesis,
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

const SYNTHESIS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    strengths: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "3 to 4 concrete strengths in plain English.",
    },
    top_patterns: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "EXACTLY 3 sharp patterns holding the user back.",
    },
    root_beliefs: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "2 to 4 hidden limiting beliefs.",
    },
    blind_spots: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "2 to 4 candid, compassionate blind spots.",
    },
    active_pillar: {
      type: Type.STRING,
      enum: ["Health", "Relationships", "Career", "Money"],
      description: "Single recommended 30-day sprint pillar.",
    },
    rfba_map: {
      type: Type.OBJECT,
      properties: {
        result: { type: Type.STRING },
        old_feelings: { type: Type.ARRAY, items: { type: Type.STRING } },
        new_feelings: { type: Type.ARRAY, items: { type: Type.STRING } },
        feeling_shifts: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              from: { type: Type.STRING },
              to: { type: Type.STRING },
              step: {
                type: Type.STRING,
                description:
                  "Concrete 30-sec body/behavior step to shift from old feeling to new feeling.",
              },
            },
            required: ["from", "to", "step"],
          },
        },
        old_beliefs: { type: Type.ARRAY, items: { type: Type.STRING } },
        new_beliefs: { type: Type.ARRAY, items: { type: Type.STRING } },
        daily_actions: { type: Type.ARRAY, items: { type: Type.STRING } },
        health_maintenance: { type: Type.STRING },
      },
      required: [
        "result",
        "old_feelings",
        "new_feelings",
        "feeling_shifts",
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

  const lowestPillars = getLowestPillars(hrcmScores);
  const answerSummary = history
    .filter((m) => m.role === "user")
    .map((m, i) => `${i + 1}) ${m.content.slice(0, 160)}`)
    .join(" | ");

  const taskInstruction = `Synthesize a plain-English personal Baseline Dossier and a single 30-Day Rewire Plan.
- top_patterns must have EXACTLY 3 crisp patterns.
- Choose ONE active_pillar (if Health <= 4 prioritize Health; otherwise pick the highest-leverage lowest pillar and always give a Health baseline maintenance rule).
- Daily actions must be tiny (<10 min) realistic daily reps.
- feeling_shifts must pair each old feeling with a target feeling and a concrete 30-sec shift step (e.g., "Drop shoulders, exhale slowly 3x, wait 5 mins before replying").`;

  const prompt = `Scores(0-10): H=${hrcmScores.health}, R=${hrcmScores.relationships}, C=${hrcmScores.career}, M=${hrcmScores.money}.
Lowest focus: ${lowestPillars.map((p) => p.label).join(", ")}.
Friction: ${frictionChips.join(", ") || "None"}.
30d goal context: ${context || "None"}.
User insights from interview: ${answerSummary}

Return strict JSON dossier and 30-Day Rewire Plan.`;

  try {
    const { data: synthesis } = await generateStructuredJson<DossierSynthesis>({
      task: "onboarding_synthesize",
      prompt,
      schema: SYNTHESIS_SCHEMA,
      taskInstruction,
      temperature: 0.35,
      maxOutputTokens: 750,
      supabase,
      userId: user.id,
    });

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
