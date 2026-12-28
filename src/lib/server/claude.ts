/** The only place that talks to Claude. It runs on the monthly credit of his plan, so it can stop but never charge. */
import Anthropic from "@anthropic-ai/sdk";
import { type Answers, type Ask, type Kind, readAnswer } from "../coach/asks";
import { inputFor, instructionsFor, SHAPES } from "./instructions";

interface Model {
  model: string;
  /** Dollars for a million tokens, which is the same as millionths of a dollar for one. */
  in: number;
  out: number;
}
export interface Setup {
  key: string;
  /** For what looks at many days. */
  strong: Model;
  /** For a reply that he waits for. */
  fast: Model;
}
/** This month's credit is used up. */
export class NoCredit extends Error {
  name = "NoCredit";
}

const QUICK: readonly Kind[] = ["tough", "good", "message"];
/** Thinking counts too, so this is about twice what an answer needs. */
const MOST_TOKENS: Partial<Record<Kind, number>> = { good: 3_000, tough: 5_000, message: 6_000, month: 16_000, review: 16_000, profile: 20_000 };
/** With one more try, if Claude is busy. The device waits a little longer. */
const PATIENCE_MS: Partial<Record<Kind, number>> = { evening: 60_000, speed: 45_000, talk: 60_000, sunday: 60_000, month: 90_000, review: 120_000, profile: 120_000 };

const isModel = (v: unknown): v is Model => {
  const { model, in: read, out } = (v ?? {}) as Partial<Model>;
  return typeof model === "string" && !!model && [read, out].every((price) => typeof price === "number" && price >= 0);
};
/** Which models there are and what they cost changes, so it stands in the server's settings. Null: not connected. */
export function claudeSetup(): Setup | null {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) return null;
  try {
    const { strong, fast } = JSON.parse(process.env.CLAUDE_MODELS ?? "") as Partial<Setup>;
    return isModel(strong) && isModel(fast) ? { key, strong, fast } : null;
  } catch {
    return null;
  }
}

/** Claude wants to hear it for every object: nothing but these fields. */
function closed(shape: unknown): unknown {
  if (Array.isArray(shape)) return shape.map(closed);
  if (typeof shape !== "object" || shape === null) return shape;
  const all = Object.fromEntries(Object.entries(shape).map(([key, value]) => [key, closed(value)]));
  return all.type === "object" ? { ...all, additionalProperties: false } : all;
}

const isEmpty = (error: unknown): boolean =>
  error instanceof Anthropic.APIError &&
  (error.status === 402 ||
    error.type === "billing_error" ||
    !!error.errorCode?.endsWith("spend_limit_reached") ||
    // It has no code of its own yet.
    (error.status === 400 && /credit balance/i.test(error.apiMessage ?? "")));

/**
 * The answer, or null when there is one that can't be used, and what it cost in millionths of a dollar.
 * Throws when Claude did not answer at all.
 */
export async function askClaude<A extends Ask>(ask: A, setup: Setup): Promise<{ answer: Answers[A["kind"]] | null; micros: number }> {
  const kind: A["kind"] = ask.kind;
  const quick = QUICK.includes(kind);
  const { model, ...price } = quick ? setup.fast : setup.strong;
  const input = inputFor(ask);
  const client = new Anthropic({ apiKey: setup.key, maxRetries: 1, logLevel: "off" });
  let reply: Anthropic.Message;
  try {
    reply = await client.messages.create(
      {
        model,
        max_tokens: MOST_TOKENS[kind] ?? 12_000,
        system: instructionsFor(ask),
        messages: [{ role: "user", content: input }],
        output_config: {
          effort: quick ? "low" : "medium",
          format: { type: "json_schema", schema: closed(SHAPES[kind]) as Record<string, unknown> },
        },
      },
      { signal: AbortSignal.timeout(PATIENCE_MS[kind] ?? 25_000) },
    );
  } catch (error) {
    throw isEmpty(error) ? new NoCredit() : error;
  }
  const { usage } = reply;
  const read = usage.input_tokens + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0);
  return { answer: usable(ask, reply, input), micros: Math.ceil(read * price.in + usage.output_tokens * price.out) };
}

function usable<A extends Ask>(ask: A, reply: Anthropic.Message, input: string): Answers[A["kind"]] | null {
  // Cut off, or refused.
  if (reply.stop_reason !== "end_turn") return null;
  const text = reply.content.findLast((block) => block.type === "text")?.text;
  try {
    return readAnswer(ask, JSON.parse(text ?? ""), input);
  } catch {
    return null;
  }
}
