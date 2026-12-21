import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import {
  buildCompactProfileSummary,
  generateStructuredJson,
  getGeminiClient,
  missingGeminiKeyMessage,
} from "@/lib/gemini";
import type { PulseAiReview, PulseValence } from "@/types/database";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PULSE_REVIEW_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    pattern_or_win: {
      type: Type.STRING,
      description:
        "1 sharp plain-English sentence (max 18 words) naming the key emotional win or pattern spotted.",
    },
    management_audit: {
      type: Type.STRING,
      description:
        "1 warm, candid plain-English sentence (max 18 words) evaluating how well the user handled their emotion.",
    },
    next_3h_nudge: {
      type: Type.STRING,
      description:
        "1 tiny concrete micro-action (max 16 words) for the next 3 hours.",
    },
  },
  required: ["pattern_or_win", "management_audit", "next_3h_nudge"],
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

  let body: {
    pulseId?: string;
    valence?: string;
    emotion?: string;
    reflection?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const valence: PulseValence | null =
    body.valence === "positive" || body.valence === "negative"
      ? body.valence
      : null;
  const emotion = String(body.emotion ?? "").trim().slice(0, 40);
  const reflection = String(body.reflection ?? "").trim().slice(0, 1500);
  const nonWsLen = reflection.replace(/\s+/g, "").length;
  const pulseId =
    typeof body.pulseId === "string" && UUID_RE.test(body.pulseId.trim())
      ? body.pulseId.trim()
      : null;

  if (!valence || !emotion) {
    return NextResponse.json(
      { error: "Mood valence and emotion are required." },
      { status: 400 },
    );
  }

  if (nonWsLen < 15) {
    return NextResponse.json(
      { error: "Please write at least 15 characters for your reflection." },
      { status: 400 },
    );
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("active_pillar, hrcm_scores, top_patterns, root_beliefs, rfba_map")
    .eq("id", user.id)
    .maybeSingle();

  try {
    const { data: review } = await generateStructuredJson<PulseAiReview>({
      task: "pulse_review",
      profileSummary: buildCompactProfileSummary(profile),
      taskInstruction:
        "Review one 3-hour mood check reflection in plain English. Zero jargon, zero Markdown symbols (*, **, #, backticks), zero lectures. Keep each of the 3 JSON sentences under 18 words.",
      prompt: `Mood: ${valence} (${emotion})
3-hour reflection: "${reflection}"

Return strict JSON with pattern_or_win, management_audit, and next_3h_nudge.`,
      schema: PULSE_REVIEW_SCHEMA,
      maxOutputTokens: 180,
      temperature: 0.3,
      supabase,
      userId: user.id,
    });

    if (pulseId) {
      const { error: updateErr } = await supabase
        .from("pulse_logs")
        .update({ ai_review: review })
        .eq("id", pulseId)
        .eq("user_id", user.id);

      if (updateErr) {
        console.error("[pulse/review update failed]", updateErr.message);
      }
    }

    return NextResponse.json({ review, pulseId });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Could not review your reflection right now.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
