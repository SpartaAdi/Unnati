import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import {
  buildCompactProfileSummary,
  generateStructuredJson,
  getGeminiClient,
  missingGeminiKeyMessage,
} from "@/lib/gemini";

const REPLY_SHIELD_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    hidden_emotion: {
      type: Type.STRING,
      description:
        "1 crisp short bullet naming the underlying emotion detected (max 14 words, plain English).",
    },
    calm_rewrite: {
      type: Type.STRING,
      description:
        "1 grounded, respectful, clear rewrite ready to send verbatim (max 32 words, zero fluff).",
    },
  },
  required: ["hidden_emotion", "calm_rewrite"],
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

  let body: { message?: string };
  try {
    body = (await request.json()) as { message?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const message = String(body.message ?? "").trim().slice(0, 800);
  if (!message) {
    return NextResponse.json(
      { error: "Paste a tense message to check first." },
      { status: 400 },
    );
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("active_pillar, hrcm_scores, top_patterns, root_beliefs, rfba_map")
    .eq("id", user.id)
    .maybeSingle();

  try {
    const { data } = await generateStructuredJson<{
      hidden_emotion: string;
      calm_rewrite: string;
    }>({
      task: "reply_shield",
      profileSummary: buildCompactProfileSummary(profile),
      taskInstruction:
        "Act as Reply Shield. Detect the hidden emotion beneath a tense message and provide ONE calm, professional rewrite. Plain English only. Zero lectures.",
      prompt: `Tense message: "${message}"

Return strict JSON { hidden_emotion, calm_rewrite }.`,
      schema: REPLY_SHIELD_SCHEMA,
      maxOutputTokens: 200,
      temperature: 0.25,
      supabase,
      userId: user.id,
    });

    return NextResponse.json(data);
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : "Could not check message.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
