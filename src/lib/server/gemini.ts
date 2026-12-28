/** The only place that talks to Gemini. Free tier: no billing account, so it can refuse but never charge. */
import { type Ask, type Answers, type Kind, readAnswer } from "../coach/asks";
import { inputFor, instructionsFor, SHAPES } from "./instructions";

const ADDRESS = "https://generativelanguage.googleapis.com/v1beta/interactions";
/** Free of charge on the free tier, both of them. The strong one can't think "minimal", and thinking counts as output. */
const MODELS = {
  small: { model: "gemini-3.5-flash-lite", generation_config: { thinking_level: "minimal", max_output_tokens: 1_000 } },
  strong: { model: "gemini-3.8-flash", generation_config: { thinking_level: "low", max_output_tokens: 4_000 } },
} as const;
const HARD: readonly Kind[] = ["speed", "talk", "profile", "month", "sunday", "review"];
const LONG: readonly Kind[] = ["profile", "month", "review"];
/** These have the most to say, and Hindi letters take more room. A whole profile is thirty lines. */
const room = <M extends { generation_config: object }>(model: M, most: number) => ({ ...model, generation_config: { ...model.generation_config, max_output_tokens: most } });
const small = (kind: Kind) => (HARD.includes(kind) ? room(MODELS.small, LONG.includes(kind) ? 6_000 : 1_600) : kind === "evening" || kind === "message" ? room(MODELS.small, 2_500) : MODELS.small);
const strong = (kind: Kind) => (LONG.includes(kind) ? room(MODELS.strong, 8_000) : MODELS.strong);
/** Not there, nothing left for today, or too busy: worth one try with the small model. */
const ELSEWHERE = [404, 429, 503];
const patience = (kind: Kind) => (LONG.includes(kind) ? 50_000 : HARD.includes(kind) || kind === "evening" ? 25_000 : 10_000);

const send = (body: object, key: string, signal: AbortSignal) =>
  fetch(ADDRESS, {
    method: "POST",
    signal,
    headers: { "content-type": "application/json", "x-goog-api-key": key, "api-revision": "2026-05-20" },
    body: JSON.stringify({ ...body, store: false }),
  });

/** The JSON in Gemini's reply, whatever it is. */
function jsonIn(reply: unknown): unknown {
  const steps = (reply as { steps?: { type?: string; content?: { type?: string; text?: string }[] }[] })?.steps ?? [];
  const text = steps
    .filter((s) => s.type === "model_output")
    .flatMap((s) => s.content ?? [])
    .map((c) => (c.type === "text" ? (c.text ?? "") : ""))
    .join("");
  return JSON.parse(text);
}

/** Throws when there is no usable answer. Nothing in the app depends on one. */
export async function askGemini<A extends Ask>(ask: A, key: string): Promise<Answers[A["kind"]]> {
  const kind: A["kind"] = ask.kind;
  const input = inputFor(ask);
  const body = {
    system_instruction: instructionsFor(ask),
    input,
    response_format: { type: "text", mime_type: "application/json", schema: SHAPES[kind] },
  };
  const signal = AbortSignal.timeout(patience(kind));
  let response = await send({ ...body, ...(HARD.includes(kind) ? strong(kind) : small(kind)) }, key, signal);
  if (HARD.includes(kind) && ELSEWHERE.includes(response.status)) response = await send({ ...body, ...small(kind) }, key, signal);
  if (!response.ok) throw new Error(`Gemini answered ${response.status}`);
  const answer = readAnswer(ask, jsonIn(await response.json()), input);
  if (!answer) throw new Error("Not an answer");
  return answer;
}
