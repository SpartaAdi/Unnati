import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import {
  buildCompactProfileSummary,
  generateStructuredJson,
  getGeminiClient,
  missingGeminiKeyMessage,
} from "@/lib/gemini";
import { awardXpAndStats } from "@/lib/gamification";

const CHECKIN_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    fact_vs_story: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        "EXACTLY 2 lean plain-text bullets separating raw Fact from added Story. No Markdown symbols.",
    },
    conduct_audit: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        "EXACTLY 2 lean plain-text bullets reviewing how the user responded (1 steady move, 1 small tweak). No Markdown symbols.",
    },
    evidence_win: {
      type: Type.STRING,
      description:
        "Optional short 1-liner proof of a calm, steady win today (empty string if none clear).",
    },
    tomorrow_rule: {
      type: Type.STRING,
      description:
        "ONE concrete, plain-English sentence rule for tomorrow morning (under 18 words, no fluff).",
    },
  },
  required: ["fact_vs_story", "conduct_audit", "evidence_win", "tomorrow_rule"],
};

interface CheckinOutput {
  fact_vs_story: string[];
  conduct_audit: string[];
  evidence_win: string;
  tomorrow_rule: string;
}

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
    rawInput?: string;
    positiveCount?: number;
    negativeCount?: number;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const rawInput = String(body.rawInput ?? "").trim().slice(0, 1200);
  if (!rawInput) {
    return NextResponse.json(
      { error: "Share a quick sentence or two about your day first." },
      { status: 400 },
    );
  }

  const positiveCount = Math.max(0, Math.round(Number(body.positiveCount ?? 0)));
  const negativeCount = Math.max(0, Math.round(Number(body.negativeCount ?? 0)));
  const total = positiveCount + negativeCount;
  const ratioText =
    total > 0
      ? `${positiveCount} Positive / ${negativeCount} Negative (${Math.round((positiveCount / total) * 100)}%)`
      : "No mood checks logged yet today";

  const [{ data: profile }, { data: latestCheckin }] = await Promise.all([
    supabase
      .from("user_profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("daily_checkins")
      .select("id, day_number, created_at")
      .eq("user_id", user.id)
      .order("day_number", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const todayIsoDate = new Date().toISOString().slice(0, 10);
  const alreadyCheckedInToday =
    latestCheckin?.created_at?.slice(0, 10) === todayIsoDate;
  const dayNumber = latestCheckin
    ? alreadyCheckedInToday
      ? latestCheckin.day_number
      : latestCheckin.day_number + 1
    : 1;

  try {
    const { data: result } = await generateStructuredJson<CheckinOutput>({
      task: "evening_checkin",
      profileSummary: buildCompactProfileSummary(profile),
      taskInstruction:
        "Produce a crisp evening check-in reflection. Plain English only. No jargon (never say RFBA, 2S2C, Ho'oponopono, or Anchor). Keep every bullet under 18 words.",
      prompt: `Today's mood ratio: ${ratioText}.
User's evening reflection: "${rawInput}"

Return strict JSON with fact_vs_story (2 bullets), conduct_audit (2 bullets), evidence_win (optional 1-liner), and tomorrow_rule (1 concrete sentence).`,
      schema: CHECKIN_SCHEMA,
      maxOutputTokens: 450,
      temperature: 0.3,
      supabase,
      userId: user.id,
    });

    const factBullets = result.fact_vs_story.slice(0, 2);
    const auditText = result.conduct_audit.slice(0, 2).join("\n");
    const winText = result.evidence_win?.trim() || null;
    const ruleText = result.tomorrow_rule?.trim() || null;

    const { data: savedCheckin, error: saveError } = await supabase
      .from("daily_checkins")
      .upsert(
        {
          user_id: user.id,
          day_number: dayNumber,
          raw_input: rawInput,
          positive_count: positiveCount,
          negative_count: negativeCount,
          fact_vs_story: { bullets: factBullets },
          conduct_audit: auditText,
          hooponopono_script: "60-Sec Reset complete.",
          evidence_win: winText,
          tomorrow_anchor: ruleText,
        },
        { onConflict: "user_id,day_number" },
      )
      .select("*")
      .single();

    if (saveError) {
      return NextResponse.json({ error: saveError.message }, { status: 500 });
    }

    if (winText) {
      await supabase.from("wins_vault").insert({
        user_id: user.id,
        situation: "Evening Check-In",
        new_behavior: winText,
        source: "checkin",
      });
    }

    if (!alreadyCheckedInToday) {
      await awardXpAndStats(supabase, user.id, "evening_checkin");
    }

    const { data: updatedProfile } = await supabase
      .from("user_profiles")
      .select("active_days, unlocked_level")
      .eq("id", user.id)
      .maybeSingle();

    return NextResponse.json({
      checkin: savedCheckin,
      fact_vs_story: factBullets,
      conduct_audit: result.conduct_audit.slice(0, 2),
      evidence_win: winText,
      tomorrow_rule: ruleText,
      active_days: updatedProfile?.active_days ?? 0,
      unlocked_level: updatedProfile?.unlocked_level ?? 1,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Could not process evening check-in.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
