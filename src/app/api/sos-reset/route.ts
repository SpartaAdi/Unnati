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

const SOS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    reframe: {
      type: Type.STRING,
      description:
        "1 lean grounded plain-text bullet (plain English, no Markdown symbols, max 22 words) separating the raw fact from the fear story.",
    },
    reset_steps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        "EXACTLY 5 short tailored lines for the 60-Sec Reset, starting with hand-on-heart breathing cue and covering: (1) 100% responsibility, (2) I'm sorry, (3) Please forgive me, (4) Thank you, (5) I love myself.",
    },
  },
  required: ["reframe", "reset_steps"],
};

interface SosOutput {
  reframe: string;
  reset_steps: string[];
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

  let body: { fact?: string; story?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const fact = String(body.fact ?? "").trim().slice(0, 500);
  const story = String(body.story ?? "").trim().slice(0, 500);
  if (!fact || !story) {
    return NextResponse.json(
      { error: "Fill in both what happened and the story in your head." },
      { status: 400 },
    );
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("active_pillar, hrcm_scores, top_patterns, root_beliefs, rfba_map")
    .eq("id", user.id)
    .maybeSingle();

  try {
    const { data } = await generateStructuredJson<SosOutput>({
      task: "sos_reset",
      profileSummary: buildCompactProfileSummary(profile),
      taskInstruction:
        "Generate a calm 1-bullet grounded reframe and a tailored 5-step 60-Sec Reset script. Start step 1 with a hand-on-heart breathing cue plus '100% responsibility'. Follow with tailored plain-English lines for 'I'm sorry', 'Please forgive me', 'Thank you', and 'I love myself'. Never say Ho'oponopono.",
      prompt: `What happened (Fact): "${fact}"
Story in my head: "${story}"

Return strict JSON { reframe, reset_steps (5 lines) }.`,
      schema: SOS_SCHEMA,
      maxOutputTokens: 450,
      temperature: 0.3,
      supabase,
      userId: user.id,
    });

    await awardXpAndStats(supabase, user.id, "sos_reset");

    return NextResponse.json({
      reframe: data.reframe,
      reset_steps: data.reset_steps.slice(0, 5),
      xp_awarded: 40,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not generate reset.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
