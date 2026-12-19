import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import {
  buildCompactProfileSummary,
  generateStructuredJson,
  getGeminiClient,
  missingGeminiKeyMessage,
} from "@/lib/gemini";
import { recordActiveDay } from "@/lib/unlocks";

const QUESTION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    question: {
      type: Type.STRING,
      description:
        "One sharp, perspective-shifting non-work reflection question (max 22 words, plain English, zero fluff).",
    },
  },
  required: ["question"],
};

export async function GET() {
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

  const todayIso = new Date().toISOString().slice(0, 10);

  // Return cached question first — never call Gemini twice in one day.
  const { data: cached } = await supabase
    .from("morning_questions")
    .select("*")
    .eq("user_id", user.id)
    .eq("question_date", todayIso)
    .maybeSingle();

  if (cached) {
    return NextResponse.json({ item: cached, cached: true });
  }

  if (!getGeminiClient()) {
    return NextResponse.json(
      { error: missingGeminiKeyMessage() },
      { status: 503 },
    );
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("active_pillar, hrcm_scores, top_patterns, root_beliefs, rfba_map")
    .eq("id", user.id)
    .maybeSingle();

  try {
    const { data } = await generateStructuredJson<{ question: string }>({
      task: "morning_question",
      profileSummary: buildCompactProfileSummary(profile),
      taskInstruction:
        "Write ONE sharp non-work perspective question for the morning (relationships, energy, stillness, identity, joy, or letting go — NOT productivity or work tasks).",
      prompt: `Date: ${todayIso}. Return strict JSON { question }.`,
      schema: QUESTION_SCHEMA,
      maxOutputTokens: 160,
      temperature: 0.7,
      supabase,
      userId: user.id,
    });

    const { error: insertError } = await supabase
      .from("morning_questions")
      .upsert(
        {
          user_id: user.id,
          question_date: todayIso,
          question: data.question.trim(),
        },
        { onConflict: "user_id,question_date", ignoreDuplicates: true },
      );

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    const { data: persisted, error: refetchError } = await supabase
      .from("morning_questions")
      .select("*")
      .eq("user_id", user.id)
      .eq("question_date", todayIso)
      .single();

    if (refetchError) {
      return NextResponse.json({ error: refetchError.message }, { status: 500 });
    }

    return NextResponse.json({ item: persisted, cached: false });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Could not generate morning question.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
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

  let body: { questionDate?: string; answer?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const questionDate = body.questionDate || new Date().toISOString().slice(0, 10);
  const answer = String(body.answer ?? "").trim().slice(0, 1000);
  if (!answer) {
    return NextResponse.json({ error: "Write a short reply first." }, { status: 400 });
  }

  const { data: updated, error } = await supabase
    .from("morning_questions")
    .update({ answer })
    .eq("user_id", user.id)
    .eq("question_date", questionDate)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await recordActiveDay(supabase, user.id, 10);
  return NextResponse.json({ item: updated });
}
