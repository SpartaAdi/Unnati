import { GoogleGenAI, ThinkingLevel, type Schema } from "@google/genai";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, UserProfile } from "@/types/database";
import { cleanDeep } from "@/lib/clean-text";

export const ROUTINE_MODEL = "gemini-3.5-flash-lite";
export const DEEP_MODEL = "gemini-helium";

export const GLOBAL_SYSTEM_INSTRUCTION =
  "Short, crisp plain-English points only. Zero fluff or lectures. NEVER output Markdown syntax (**, *, #, backticks) inside JSON string values. Return clean plain text only.";

export type GeminiTask =
  | "pulse_review"
  | "evening_checkin"
  | "sos_reset"
  | "reply_shield"
  | "morning_question"
  | "ask_unnati"
  | "onboarding_interview"
  | "onboarding_synthesize"
  | "weekly_review"
  | "sprint_graduation";

const DEEP_TASKS = new Set<GeminiTask>([
  "onboarding_synthesize",
  "weekly_review",
  "sprint_graduation",
]);

export function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

export function missingGeminiKeyMessage() {
  return "GEMINI_API_KEY is missing. Add it to .env.local (from https://aistudio.google.com/apikey) and restart the server.";
}

export function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

/**
 * Compact (<150 token) profile summary sent instead of raw chat history.
 */
export function buildCompactProfileSummary(
  profile: Partial<UserProfile> | null | undefined,
): string {
  if (!profile) return "New user, no baseline profile yet.";

  const scores = profile.hrcm_scores ?? {};
  const parts = [
    `Pillar: ${profile.active_pillar ?? "unset"}`,
    `Scores(0-10): H=${scores.health ?? "-"} R=${scores.relationships ?? "-"} C=${scores.career ?? "-"} M=${scores.money ?? "-"}`,
  ];

  if (profile.top_patterns?.length) {
    parts.push(`Patterns: ${profile.top_patterns.slice(0, 3).join("; ")}`);
  }
  if (profile.root_beliefs?.length) {
    parts.push(`Beliefs: ${profile.root_beliefs.slice(0, 2).join("; ")}`);
  }
  if (profile.rfba_map?.result) {
    parts.push(`30d goal: ${profile.rfba_map.result.slice(0, 120)}`);
  }

  return parts.join(" | ").slice(0, 560);
}

interface GenerateStructuredOptions {
  task: GeminiTask;
  prompt: string;
  schema: Schema;
  taskInstruction?: string;
  profileSummary?: string;
  temperature?: number;
  maxOutputTokens?: number;
  supabase?: SupabaseClient<Database> | null;
  userId?: string | null;
}

export async function generateStructuredJson<T>({
  task,
  prompt,
  schema,
  taskInstruction,
  profileSummary,
  temperature = 0.35,
  maxOutputTokens,
  supabase,
  userId,
}: GenerateStructuredOptions): Promise<{
  data: T;
  model: string;
  inputTokens: number;
  outputTokens: number;
}> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error(missingGeminiKeyMessage());
  }

  const isDeep = DEEP_TASKS.has(task);
  const primaryModel = isDeep ? DEEP_MODEL : ROUTINE_MODEL;
  const tokenCap = isDeep
    ? Math.min(750, maxOutputTokens ?? 750)
    : Math.max(160, Math.min(450, maxOutputTokens ?? 450));

  const systemInstruction = [
    GLOBAL_SYSTEM_INSTRUCTION,
    taskInstruction ?? "",
    profileSummary ? `Compact User Context: ${profileSummary}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const callModel = async (targetModel: string, timeoutMs: number) => {
    const abortController = new AbortController();
    const timer = setTimeout(() => abortController.abort(), timeoutMs);
    try {
      return await ai.models.generateContent({
        model: targetModel,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: schema,
          temperature,
          maxOutputTokens: tokenCap,
          abortSignal: abortController.signal,
          thinkingConfig: {
            thinkingLevel:
              targetModel === ROUTINE_MODEL
                ? ThinkingLevel.MINIMAL
                : ThinkingLevel.LOW,
          },
        },
      });
    } finally {
      clearTimeout(timer);
    }
  };

  let usedModel = primaryModel;
  let response;
  try {
    response = await callModel(primaryModel, isDeep ? 22000 : 15000);
  } catch (err) {
    if (!isDeep) throw err;
    console.warn(
      `[gemini] ${primaryModel} failed/timed out, falling back to ${ROUTINE_MODEL}:`,
      err instanceof Error ? err.message : String(err),
    );
    usedModel = ROUTINE_MODEL;
    response = await callModel(ROUTINE_MODEL, 15000);
  }

  const rawText = response.text;
  if (!rawText) {
    throw new Error("Empty response from Gemini.");
  }

  const parsed = JSON.parse(rawText) as T;
  const data = cleanDeep(parsed);

  const usage = response.usageMetadata;
  const inputTokens =
    usage?.promptTokenCount ?? estimateTokens(systemInstruction + prompt);
  const outputTokens =
    usage?.candidatesTokenCount ?? estimateTokens(rawText);

  if (supabase && userId) {
    const { error: logError } = await supabase.from("api_usage_logs").insert({
      user_id: userId,
      task,
      model: usedModel,
      input_tokens: inputTokens,
      output_tokens: outputTokens,
    });
    if (logError) {
      console.error("[gemini usage log failed]", logError.message);
    }
  }

  return { data, model: usedModel, inputTokens, outputTokens };
}
