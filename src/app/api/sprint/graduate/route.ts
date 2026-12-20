import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import {
  buildCompactProfileSummary,
  generateStructuredJson,
  getGeminiClient,
  missingGeminiKeyMessage,
} from "@/lib/gemini";

const GRADUATION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    review_bullets: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        "EXACTLY 4 lean, plain-English sprint review bullets covering: biggest shift, recurring friction, best win, and carry-forward rule for Sprint 2.",
    },
  },
  required: ["review_bullets"],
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

  const thirtyDaysAgoIso = new Date(
    Date.now() - 30 * 24 * 60 * 60 * 1000,
  ).toISOString();

  const [profileRes, pulsesRes, winsRes, eqSnapRes] = await Promise.all([
    supabase.from("user_profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("pulse_logs")
      .select("valence, trigger_tag")
      .eq("user_id", user.id)
      .gte("created_at", thirtyDaysAgoIso),
    supabase
      .from("wins_vault")
      .select("new_behavior")
      .eq("user_id", user.id)
      .gte("created_at", thirtyDaysAgoIso)
      .limit(10),
    supabase
      .from("eq_snapshots")
      .select("score")
      .eq("user_id", user.id)
      .order("snapshot_date", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const profile = profileRes.data;
  const pulses = pulsesRes.data ?? [];
  const posCount = pulses.filter((p) => p.valence === "positive").length;
  const ratio = pulses.length > 0 ? Math.round((posCount / pulses.length) * 100) : 0;
  const day1 = profile?.sprint_day1_snapshot ?? {};
  const day30Eq = eqSnapRes.data?.score ?? 0;

  try {
    const { data } = await generateStructuredJson<{ review_bullets: string[] }>({
      task: "sprint_graduation",
      profileSummary: buildCompactProfileSummary(profile),
      taskInstruction:
        "Write a crisp 4-bullet Day-30 Sprint Graduation review. Plain English only. Zero fluff.",
      prompt: `Sprint ${profile?.sprint_number ?? 1} pillar: ${profile?.active_pillar ?? "General"}.
30-day mood ratio: ${ratio}% positive (${posCount}/${pulses.length}).
Day 1 EQ: ${day1.eq_score ?? "—"} → Day 30 EQ: ${day30Eq}.
Wins count: ${winsRes.data?.length ?? 0}. Top win: ${winsRes.data?.[0]?.new_behavior ?? "Consistent self-awareness"}.

Return strict JSON { review_bullets (4 items) }.`,
      schema: GRADUATION_SCHEMA,
      maxOutputTokens: 550,
      temperature: 0.35,
      supabase,
      userId: user.id,
    });

    return NextResponse.json({
      review_bullets: data.review_bullets.slice(0, 4),
      day1,
      day30: {
        hrcm_scores: profile?.hrcm_scores ?? {},
        eq_score: day30Eq,
        captured_at: new Date().toISOString(),
      },
    });
  } catch (error) {
    const msg =
      error instanceof Error
        ? error.message
        : "Could not generate Sprint summary.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
