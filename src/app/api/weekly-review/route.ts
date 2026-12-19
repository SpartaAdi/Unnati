import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import {
  buildCompactProfileSummary,
  generateStructuredJson,
  getGeminiClient,
  missingGeminiKeyMessage,
} from "@/lib/gemini";

const WEEKLY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    insights: {
      type: Type.STRING,
      description:
        "3 crisp plain-English bullet lines summarizing what shifted this week, top bottleneck, and 1 adjustment for next week (bold key phrases).",
    },
    top_triggers: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Up to 3 recurring triggers spotted this week.",
    },
  },
  required: ["insights", "top_triggers"],
};

export async function POST() {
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

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const [profileRes, pulsesRes, checkinsRes, latestReviewRes] = await Promise.all([
    supabase.from("user_profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("pulse_logs")
      .select("valence, emotion, trigger_tag, note")
      .eq("user_id", user.id)
      .gte("created_at", sevenDaysAgo)
      .order("created_at", { ascending: false })
      .limit(40),
    supabase
      .from("daily_checkins")
      .select("evidence_win, tomorrow_anchor")
      .eq("user_id", user.id)
      .gte("created_at", sevenDaysAgo)
      .order("created_at", { ascending: false })
      .limit(7),
    supabase
      .from("weekly_reviews")
      .select("week_number")
      .eq("user_id", user.id)
      .order("week_number", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const pulses = pulsesRes.data ?? [];
  const positiveCount = pulses.filter((p) => p.valence === "positive").length;
  const positiveRatio = pulses.length > 0 ? positiveCount / pulses.length : 0;

  const moodSummary = pulses
    .slice(0, 15)
    .map((p) => `${p.valence[0]}:${p.emotion}${p.trigger_tag ? `(${p.trigger_tag})` : ""}`)
    .join(", ");

  const winsSummary = (checkinsRes.data ?? [])
    .map((c) => c.evidence_win)
    .filter(Boolean)
    .slice(0, 4)
    .join("; ");

  try {
    const { data: review } = await generateStructuredJson<{
      insights: string;
      top_triggers: string[];
    }>({
      task: "weekly_review",
      profileSummary: buildCompactProfileSummary(profileRes.data),
      taskInstruction:
        "Run a crisp Weekly Living Calibration. Highlight what improved, what triggered friction, and ONE simple focus adjustment for next week.",
      prompt: `7-day mood ratio: ${Math.round(positiveRatio * 100)}% positive (${positiveCount}/${pulses.length}).
Recent moods: ${moodSummary || "Few checks logged"}.
Check-in wins: ${winsSummary || "None yet"}.

Return strict JSON { insights, top_triggers }.`,
      schema: WEEKLY_SCHEMA,
      maxOutputTokens: 800,
      temperature: 0.35,
      supabase,
      userId: user.id,
    });

    const nextWeek = (latestReviewRes.data?.week_number ?? 0) + 1;

    const { data: saved, error } = await supabase
      .from("weekly_reviews")
      .insert({
        user_id: user.id,
        week_number: nextWeek,
        positive_ratio: Number(positiveRatio.toFixed(2)),
        top_triggers: review.top_triggers.slice(0, 3),
        insights: review.insights,
        profile_updates: {},
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ review: saved });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not run weekly review.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
