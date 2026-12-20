import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import {
  buildCompactProfileSummary,
  generateStructuredJson,
  getGeminiClient,
  missingGeminiKeyMessage,
} from "@/lib/gemini";
import { matchLocalHelpAnswer } from "@/lib/glossary";

const ASK_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    bullets: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        "2 to 3 crisp, calm, plain-English bullets answering the user's question directly. No Markdown symbols.",
    },
  },
  required: ["bullets"],
};

interface AskOutput {
  bullets: string[];
}

export async function POST(request: Request) {
  let body: { question?: string; pageTitle?: string };
  try {
    body = (await request.json()) as { question?: string; pageTitle?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const question = String(body.question ?? "").trim().slice(0, 400);
  const pageTitle = String(body.pageTitle ?? "Today").trim().slice(0, 40);

  if (!question) {
    return NextResponse.json(
      { error: "Ask a short question first." },
      { status: 400 },
    );
  }

  // Zero-AI fast path for app/glossary questions
  const localBullets = matchLocalHelpAnswer(question, pageTitle);
  if (localBullets) {
    return NextResponse.json({ bullets: localBullets, source: "local" });
  }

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

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("active_pillar, hrcm_scores, top_patterns, root_beliefs, rfba_map")
    .eq("id", user.id)
    .maybeSingle();

  try {
    const { data } = await generateStructuredJson<AskOutput>({
      task: "ask_unnati",
      profileSummary: buildCompactProfileSummary(profile),
      taskInstruction:
        "Answer the user's question with 2 to 3 calm, practical, plain-English bullet points grounded in the current page. Zero fluff or lectures.",
      prompt: `Current page: ${pageTitle}\nQuestion: ${question}\nReturn strict JSON with 2-3 bullets.`,
      schema: ASK_SCHEMA,
      maxOutputTokens: 180,
      temperature: 0.35,
      supabase,
      userId: user.id,
    });

    return NextResponse.json({
      bullets: (data.bullets ?? []).slice(0, 3),
      source: "ai",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not answer right now.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
