import { getClient } from "../auth/session";
import { type Answers, type Ask, type AskOf, type Kind, readAnswer } from "./asks";
import type { Digest, Note } from "./digest";
import { CONTACT } from "./placeholders";

/** A little longer than the server waits for Google. */
const PATIENCE_MS: Record<Kind, number> = {
  question: 12_000,
  tough: 12_000,
  good: 12_000,
  evening: 17_000,
  plan: 28_000,
  week: 28_000,
};

export type Got<K extends Kind> = { answer: Answers[K]; why?: undefined } | { answer: null; why: "no_key" | "failed" | "stopped" };

/** Every text of his in a request, in a fixed order, through `change`. Labels and counts stay as they are. */
function eachText(ask: Ask, change: (text: string) => string): Ask {
  const plan = (known: Extract<Ask, { known: unknown }>["known"]) => ({ ...known, plan: known.plan.map(change) });
  switch (ask.kind) {
    case "question":
    case "plan":
      return { ...ask, told: ask.told.map((t) => ({ question: change(t.question), answer: change(t.answer) })) };
    case "tough":
    case "good":
      return { ...ask, text: change(ask.text), known: plan(ask.known) };
    default:
      return {
        ...ask,
        lines: ask.lines.map((l) => ({ ...l, text: change(l.text), ...(l.went !== undefined && { went: change(l.went) }) })),
        known: plan(ask.known),
      };
  }
}

/** Every text in an answer, through `change`. Null when one of them can't be used. */
function named<T>(value: T, change: (text: string) => string | null): T | null {
  if (typeof value === "string") return change(value) as T | null;
  if (typeof value !== "object" || value === null) return value;
  const entries = Object.entries(value).map(([key, item]) => [key, named(item, change), item] as const);
  if (entries.some(([, now, was]) => now === null && was !== null)) return null;
  return (Array.isArray(value) ? entries.map(([, now]) => now) : Object.fromEntries(entries.map(([key, now]) => [key, now]))) as T;
}

/**
 * Hides the names, asks, checks the answer once more and puts the names back. Never throws, and nothing waits for it.
 * `lastLook` runs right before it sends: his list of names to hide, or null when it may not go any more.
 */
export async function askCoach<K extends Kind>(ask: AskOf<K>, lastLook: () => readonly string[] | null): Promise<Got<K>> {
  const failed: Got<K> = { answer: null, why: "failed" };
  try {
    // Everything that can take a while comes first. After the last look nothing waits.
    const { hide } = await import("./hide");
    const { data } = await getClient().auth.getSession();
    if (!data.session) return failed;
    const own = lastLook();
    if (!own) return { answer: null, why: "stopped" };
    const texts: string[] = [];
    eachText(ask as Ask, (text) => (texts.push(text), text));
    const hidden = hide(texts, own);
    if (hidden.texts.some((text) => CONTACT.test(text))) return failed;
    let next = 0;
    const body = JSON.stringify(eachText(ask as Ask, () => hidden.texts[next++]));
    const response = await fetch("/api/coach", {
      method: "POST",
      signal: AbortSignal.timeout(PATIENCE_MS[ask.kind]),
      headers: { authorization: `Bearer ${data.session.access_token}`, "content-type": "application/json" },
      body,
    });
    if (response.status === 204) return { answer: null, why: "no_key" };
    if (!response.ok) return failed;
    const answer = readAnswer(ask.kind as K, await response.json(), body);
    const whole = answer && named(answer, hidden.back);
    return whole ? { answer: whole } : failed;
  } catch {
    return failed;
  }
}

const NOTE_MS = 15_000;

/** Gemini's focus and note for tomorrow, or null for any reason at all. Nothing waits for it. */
export async function askForNote(digest: Digest): Promise<Note | null> {
  try {
    const { data } = await getClient().auth.getSession();
    if (!data.session) return null;
    const response = await fetch("/api/note", {
      method: "POST",
      signal: AbortSignal.timeout(NOTE_MS),
      headers: { authorization: `Bearer ${data.session.access_token}`, "content-type": "application/json" },
      body: JSON.stringify(digest),
    });
    return response.status === 200 ? ((await response.json()) as Note) : null;
  } catch {
    return null;
  }
}
