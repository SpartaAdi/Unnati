import { getClient } from "../auth/session";
import { type Answers, type Ask, type AskOf, type Kind, type Known, type Line, readAnswer, type Told } from "./asks";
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
  const of = (known: Known): Known => ({
    ...known,
    plan: known.plan.map(change),
    mine: known.mine.map(thought),
    noticed: known.noticed && change(known.noticed),
  });
  const thought = <T extends { thought: string }>(t: T): T => ({ ...t, thought: change(t.thought) });
  const told = (all: Told[]) => all.map((t) => ({ question: change(t.question), answer: change(t.answer) }));
  const line = <T extends Line>(l: T): T => ({
    ...l,
    text: change(l.text),
    ...(l.feared !== undefined && { feared: change(l.feared) }),
    ...(l.went !== undefined && { went: change(l.went) }),
  });
  switch (ask.kind) {
    case "question":
    case "plan":
      return { ...ask, told: told(ask.told) };
    case "tough":
    case "good":
      return { ...ask, text: change(ask.text), known: of(ask.known) };
    case "evening":
      return { ...ask, lines: ask.lines.map(line), known: of(ask.known) };
    case "week":
      return { ...ask, lines: ask.lines.map(line), known: of(ask.known), told: told(ask.told), refused: ask.refused.map(thought) };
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
    const asked = eachText(ask as Ask, () => hidden.texts[next++]);
    const body = JSON.stringify(asked);
    const response = await fetch("/api/coach", {
      method: "POST",
      signal: AbortSignal.timeout(PATIENCE_MS[ask.kind]),
      headers: { authorization: `Bearer ${data.session.access_token}`, "content-type": "application/json" },
      body,
    });
    if (response.status === 204) return { answer: null, why: "no_key" };
    if (!response.ok) return failed;
    const answer = readAnswer(asked, await response.json(), body) as Answers[K] | null;
    const whole = answer && named(answer, hidden.back);
    return whole ? { answer: whole } : failed;
  } catch {
    return failed;
  }
}
