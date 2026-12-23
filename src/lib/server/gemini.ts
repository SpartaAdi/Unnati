/** The only place that talks to Gemini. Free tier: no billing account, so it can refuse but never charge. */
import { type Ask, type Answers, type Kind, readAnswer } from "../coach/asks";
import { type Digest, digestLines, type Note } from "../coach/digest";
import { soundsUnsafe } from "../coach/safety";
import { inputFor, instructionsFor, SHAPES } from "./instructions";

const ADDRESS = "https://generativelanguage.googleapis.com/v1beta/interactions";
/** Free of charge on the free tier, both of them. The strong one can't think "minimal", and thinking counts as output. */
const MODELS = {
  small: { model: "gemini-3.5-flash-lite", generation_config: { thinking_level: "minimal", max_output_tokens: 700 } },
  strong: { model: "gemini-3.8-flash", generation_config: { thinking_level: "low", max_output_tokens: 4_000 } },
} as const;
const HARD: readonly Kind[] = ["plan", "week"];
/** Not there, nothing left for today, or too busy: worth one try with the small model. */
const ELSEWHERE = [404, 429, 503];
const patience = (kind: Kind) => (HARD.includes(kind) ? 25_000 : kind === "evening" ? 15_000 : 10_000);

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
    system_instruction: instructionsFor(kind),
    input,
    response_format: { type: "text", mime_type: "application/json", schema: SHAPES[kind] },
  };
  const signal = AbortSignal.timeout(patience(kind));
  let response = await send({ ...body, ...MODELS[HARD.includes(kind) ? "strong" : "small"] }, key, signal);
  if (HARD.includes(kind) && ELSEWHERE.includes(response.status)) response = await send({ ...body, ...MODELS.small }, key, signal);
  if (!response.ok) throw new Error(`Gemini answered ${response.status}`);
  const answer = readAnswer(kind, jsonIn(await response.json()), input);
  if (!answer) throw new Error("Not an answer");
  return answer;
}

/* The evening note, until the evening asks through `askGemini` too. */
const LONGEST = { focus: 140, note: 240 };

const ROLE = `You write one short evening note for one person who is learning to handle tough moments calmly.
You get counts and labels only. Never guess what happened, and never invent people or events.
"Not heard", "Off plan" and the like are kinds of tough moments. "Handled well" means they met one calmly.
Write plain, warm, simple English to "you". No Markdown, no lists, no emoji.
Never blame, never diagnose, never say "you should have".
focus: one sentence for tomorrow in the form "If ..., I ...". At most 90 characters.
note: one or two sentences: what is going well or what to look after tomorrow, and how. At most 160 characters.`;

const TEXT = { type: "string" };
const SHAPE = { type: "object", properties: { focus: TEXT, note: TEXT }, required: ["focus", "note"] };

/** Not for a note from a machine: links, and anything near harm or medicine. */
const NEVER = /https?:|www\.|suicid|self.?harm|\b(kill|die|dying|death|hurt yourself|end your life|medication|diagnos)/i;

/** Plain text on one line, whatever came back. */
const clean = (text: string) =>
  text
    .replace(/[*_`#>]+/g, "")
    .replace(/\s+/g, " ")
    .trim();

function readReply(reply: unknown): Note {
  const { focus, note } = jsonIn(reply) as Partial<Note>;
  if (typeof focus !== "string" || typeof note !== "string") throw new Error("Not a note");
  const result = { focus: clean(focus), note: clean(note) };
  for (const key of ["focus", "note"] as const) {
    const value = result[key];
    if (!value || [...value].length > LONGEST[key] || NEVER.test(value) || soundsUnsafe(value)) {
      throw new Error("Not a note");
    }
  }
  return result;
}

/** Throws when there is no usable answer. Tomorrow's card does not depend on it. */
export async function askForNote(digest: Digest, key: string): Promise<Note> {
  const body = {
    system_instruction: ROLE,
    input: digestLines(digest).join("\n"),
    response_format: { type: "text", mime_type: "application/json", schema: SHAPE },
    ...MODELS.small,
  };
  const response = await send(body, key, AbortSignal.timeout(12_000));
  if (!response.ok) throw new Error(`Gemini answered ${response.status}`);
  return readReply(await response.json());
}
