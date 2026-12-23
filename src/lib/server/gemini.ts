/** The one request this app makes to Gemini. Free tier: no billing account, so it can refuse but never charge. */
import { type Digest, digestLines, type Note } from "../coach/digest";
import { soundsUnsafe } from "../coach/safety";

const ADDRESS = "https://generativelanguage.googleapis.com/v1beta/interactions";
/** The cheapest current model. Free of charge on the free tier. */
const MODEL = "gemini-3.5-flash-lite";
const PATIENCE_MS = 12_000;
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
  const steps = (reply as { steps?: { type?: string; content?: { type?: string; text?: string }[] }[] })?.steps ?? [];
  const text = steps
    .filter((s) => s.type === "model_output")
    .flatMap((s) => s.content ?? [])
    .map((c) => (c.type === "text" ? (c.text ?? "") : ""))
    .join("");
  const { focus, note } = JSON.parse(text) as Partial<Note>;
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
export async function askGemini(digest: Digest, key: string): Promise<Note> {
  const response = await fetch(ADDRESS, {
    method: "POST",
    signal: AbortSignal.timeout(PATIENCE_MS),
    headers: { "content-type": "application/json", "x-goog-api-key": key, "api-revision": "2026-05-20" },
    body: JSON.stringify({
      model: MODEL,
      system_instruction: ROLE,
      input: digestLines(digest).join("\n"),
      generation_config: { thinking_level: "minimal", max_output_tokens: 500 },
      response_format: { type: "text", mime_type: "application/json", schema: SHAPE },
      store: false,
    }),
  });
  if (!response.ok) throw new Error(`Gemini answered ${response.status}`);
  return readReply(await response.json());
}
