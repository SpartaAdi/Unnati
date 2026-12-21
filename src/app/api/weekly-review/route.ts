import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import {
  buildCompactProfileSummary,
  generateStructuredJson,
  getGeminiClient,
  missingGeminiKeyMessage,
} from "@/lib/gemini";
import { cleanText } from "@/lib/clean-text";
import { getTopCounts } from "@/lib/gamification";

const WEEKLY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    trigger_reality_check: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        "2 to 3 crisp plain-text bullets comparing Expected vs. Actual triggers spotted this week. No Markdown symbols.",
    },
    deeper_pattern: {
      type: Type.STRING,
      description:
        "1 sharp plain-English sentence naming a possible deeper limiting belief or root pattern noticed.",
    },
    suggested_plan_updates: {
      type: Type.OBJECT,
      properties: {
        new_belief: {
          type: Type.STRING,
          description: "Optional refined replacement belief to add to the 30-Day Rewire Plan.",
        },
        new_action: {
          type: Type.STRING,
          description: "Optional tiny daily action (<10 min) micro-update.",
        },
        health_rule: {
          type: Type.STRING,
          description: "Optional tweak to keep the Health baseline steady.",
        },
      },
      required: ["new_belief", "new_action", "health_rule"],
    },
    hrcm_prompt: {
      type: Type.STRING,
      description:
        "1 short encouraging sentence inviting a quick 0-10 HRCM re-score.",
    },
    top_triggers: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Up to 3 recurring triggers spotted this week.",
    },
  },
  required: [
    "trigger_reality_check",
    "deeper_pattern",
    "suggested_plan_updates",
    "hrcm_prompt",
    "top_triggers",
  ],
};

interface WeeklyCalibrationOutput {
  trigger_reality_check: string[];
  deeper_pattern: string;
  suggested_plan_updates: {
    new_belief: string;
    new_action: string;
    health_rule: string;
  };
  hrcm_prompt: string;
  top_triggers: string[];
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

  let body: { force?: boolean } = {};
  try {
    body = (await request.json()) as { force?: boolean };
  } catch {
    body = {};
  }

  const sevenDaysAgoIso = new Date(
    Date.now() - 7 * 24 * 60 * 60 * 1000,
  ).toISOString();

  const [profileRes, pulsesRes, winsRes, checkinsRes, latestReviewRes] =
    await Promise.all([
      supabase
        .from("user_profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("pulse_logs")
        .select("valence, emotion, trigger_tag, note, ai_review")
        .eq("user_id", user.id)
        .gte("created_at", sevenDaysAgoIso)
        .order("created_at", { ascending: false })
        .limit(80),
      supabase
        .from("wins_vault")
        .select("new_behavior")
        .eq("user_id", user.id)
        .gte("created_at", sevenDaysAgoIso)
        .limit(10),
      supabase
        .from("daily_checkins")
        .select("id")
        .eq("user_id", user.id)
        .gte("created_at", sevenDaysAgoIso),
      supabase
        .from("weekly_reviews")
        .select("week_number, created_at")
        .eq("user_id", user.id)
        .order("week_number", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

  // Enforce once-per-7-days guard unless manual test trigger (`force: true`)
  const lastRunMs = latestReviewRes.data?.created_at
    ? new Date(latestReviewRes.data.created_at).getTime()
    : 0;
  const daysSinceLast = (Date.now() - lastRunMs) / (1000 * 60 * 60 * 24);
  if (lastRunMs > 0 && daysSinceLast < 7 && !body.force) {
    return NextResponse.json(
      {
        error: `Weekly calibration already ran ${Math.floor(daysSinceLast)}d ago. Use Test Trigger if you want to run early.`,
      },
      { status: 429 },
    );
  }

  const pulses = pulsesRes.data ?? [];
  const positiveCount = pulses.filter((p) => p.valence === "positive").length;
  const positiveRatio = pulses.length > 0 ? positiveCount / pulses.length : 0;
  const aggTriggers = getTopCounts(pulses.map((p) => p.trigger_tag), 5)
    .map((t) => `${t.label}(${t.count})`)
    .join(", ");
  const aggEmotions = getTopCounts(pulses.map((p) => p.emotion), 5)
    .map((e) => `${e.label}(${e.count})`)
    .join(", ");
  const winCount = winsRes.data?.length ?? 0;
  const winSnippets = (winsRes.data ?? [])
    .slice(0, 3)
    .map((w) => cleanText(w.new_behavior).slice(0, 60))
    .join("; ");

  const reflectionThemes = pulses
    .filter((p) => (p.note && p.note.trim().length > 0) || p.ai_review?.pattern_or_win)
    .slice(0, 6)
    .map((p) => {
      const summary = p.ai_review?.pattern_or_win
        ? cleanText(p.ai_review.pattern_or_win)
        : cleanText(p.note ?? "");
      return `${p.valence}/${cleanText(p.emotion)}: ${summary.slice(0, 85)}`;
    });
  const reflectionThemesLine =
    reflectionThemes.length > 0
      ? `\n- 3-hour reflection themes:\n  - ${reflectionThemes.join("\n  - ")}`
      : "";

  try {
    const { data: calibration } =
      await generateStructuredJson<WeeklyCalibrationOutput>({
        task: "weekly_review",
        profileSummary: buildCompactProfileSummary(profileRes.data),
        taskInstruction:
          "Run a Weekly Living Profile Calibration using ONLY this compact aggregated 7-day summary (including top 3-hour reflection themes). Reply in lean, plain-English bullets with zero fluff.",
        prompt: `7-day aggregated stats:
- Mood ratio: ${Math.round(positiveRatio * 100)}% positive (${positiveCount}/${pulses.length} checks)
- Check-ins completed: ${checkinsRes.data?.length ?? 0}
- Top triggers: ${aggTriggers || "none tagged"}
- Top emotions: ${aggEmotions || "none logged"}
- Wins logged: ${winCount} (${winSnippets || "none yet"})${reflectionThemesLine}

Return strict JSON with trigger_reality_check, deeper_pattern, suggested_plan_updates, hrcm_prompt, and top_triggers.`,
        schema: WEEKLY_SCHEMA,
        maxOutputTokens: 750,
        temperature: 0.35,
        supabase,
        userId: user.id,
      });

    const insightsText = [
      ...calibration.trigger_reality_check.slice(0, 3),
      `Deeper pattern: ${calibration.deeper_pattern}`,
    ].join("\n");

    const nextWeek = (latestReviewRes.data?.week_number ?? 0) + 1;

    const { data: saved, error } = await supabase
      .from("weekly_reviews")
      .insert({
        user_id: user.id,
        week_number: nextWeek,
        positive_ratio: Number(positiveRatio.toFixed(2)),
        top_triggers: calibration.top_triggers.slice(0, 3),
        insights: insightsText,
        profile_updates: calibration.suggested_plan_updates,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      review: saved,
      calibration,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not run weekly review.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
