import { getClient } from "../auth/session";
import type { LocalDate } from "../day";
import type { Ai } from "../records";
import { type Answers, type Ask, type AskOf, type Kind, readAnswer, wordsIn } from "./asks";

/** A little longer than the server waits. Claude thinks first, so it takes longer. */
const PATIENCE_MS: Record<Ai, Record<Kind, number>> = {
  claude: { tough: 28_000, good: 28_000, message: 28_000, evening: 63_000, speed: 48_000, talk: 63_000, sunday: 63_000, month: 93_000, review: 123_000, profile: 123_000 },
  gemini: { tough: 12_000, good: 12_000, message: 12_000, evening: 28_000, speed: 28_000, talk: 28_000, sunday: 28_000, month: 53_000, review: 53_000, profile: 53_000 },
};

/** empty: Claude's credit is used up. stopped: it may not go any more. */
export type Got<K extends Kind> = { answer: Answers[K]; why?: undefined } | { answer: null; why: "no_key" | "empty" | "failed" | "stopped" };

/**
 * Asks one AI, with every word as he wrote it, and checks the answer. Never throws, and nothing waits for it.
 * `lastLook` runs right before it sends, and says whether it may still go.
 */
export async function askCoach<K extends Kind>(ask: AskOf<K>, ai: Ai, day: LocalDate, lastLook: () => boolean): Promise<Got<K>> {
  const failed: Got<K> = { answer: null, why: "failed" };
  try {
    // Everything that can take a while comes first. After the last look nothing waits.
    const { data } = await getClient().auth.getSession();
    if (!data.session) return failed;
    const body = JSON.stringify(ask);
    if (!lastLook()) return { answer: null, why: "stopped" };
    const response = await fetch("/api/coach", {
      method: "POST",
      signal: AbortSignal.timeout(PATIENCE_MS[ai][ask.kind]),
      headers: {
        authorization: `Bearer ${data.session.access_token}`,
        "content-type": "application/json",
        "x-unnati-ai": ai,
        "x-unnati-day": day,
      },
      body,
    });
    if (response.status === 204) return { answer: null, why: "no_key" };
    if (response.status === 402) return { answer: null, why: "empty" };
    if (!response.ok) return failed;
    const answer = readAnswer(ask as Ask, await response.json(), wordsIn(ask)) as Answers[K] | null;
    return answer ? { answer } : failed;
  } catch {
    return failed;
  }
}
