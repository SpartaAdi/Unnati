/** What an answer from Gemini changes in his entries, and when it no longer counts. */
import type { RecordOf } from "../records";
import type { Answers, GoodReply, Read, ToughReply } from "./asks";
import { staysHere } from "./digest";
import { maySend } from "./material";
import type { Pattern } from "./playbook";
import type { Reading } from "./read";

type Check = RecordOf<"mood_checks">;
type Review = NonNullable<Check["review"]>;
export const BLANK: Review = { pattern: null, place: null, strength: 1, step: null, lighter: null };

/** The reply to a hard moment, unless he said that it missed. */
export function toughReply(check: Check | undefined): ToughReply | null {
  const reply = check?.side === "tough" && !check.is_private ? check.review?.reply : undefined;
  return reply && "way" in reply && !reply.missed ? reply : null;
}
export function goodReply(check: Check | undefined): GoodReply | null {
  const reply = check?.side === "good" && !check.is_private ? check.review?.reply : undefined;
  return reply && "worked" in reply ? reply : null;
}

/**
 * What to save when an answer comes, or null when it came too late: the entry is gone, has other words now,
 * or may no longer be sent. What he said himself always stays.
 */
export function withReply(
  entry: Check | undefined,
  { note, answer, since, guess, dangerOnly }: {
    /** The words that were sent. */
    note: string;
    answer: Answers["tough"] | Answers["good"];
    since: string | null;
    /** What the app itself makes of the feeling. Any other feeling is his. */
    guess: string | null;
    dangerOnly?: boolean;
  },
): Partial<Check> | null {
  if (!entry || entry.note !== note || !maySend(entry, since)) return null;
  if ("danger" in answer) return { is_private: true, emotion: null, review: { ...BLANK, danger: "yes" } };
  const was: Review = { ...BLANK, ...entry.review };
  if (dangerOnly || was.reply || entry.side !== ("way" in answer ? "tough" : "good")) return null;
  if (!("way" in answer)) return { emotion: entry.emotion, review: { ...was, reply: answer } };
  const his = entry.emotion !== null && entry.emotion !== guess;
  return {
    emotion: his ? entry.emotion : answer.feeling,
    review: { ...was, pattern: was.told ? was.pattern : (answer.pattern ?? was.pattern), reply: answer },
  };
}

/** "This is not about danger." Advice comes back, and the entry is never sent. */
export const withoutDanger = (
  entry: Check,
  seen: Pick<Reading, "pattern" | "place" | "strength" | "feeling">,
): Partial<Check> => ({
  is_private: false,
  emotion: entry.emotion ?? seen.feeling,
  review: { ...BLANK, pattern: seen.pattern, place: seen.place, strength: seen.strength, danger: "no" },
});

/** How many hard entries of that day are about the same thing, this one included. */
export function timesToday(checks: Check[], entry: Check): number {
  const pattern: Pattern | null = entry.review?.pattern ?? null;
  if (!pattern) return 0;
  return checks.filter(
    (c) => c.local_date === entry.local_date && c.side === "tough" && !c.is_private && c.review?.pattern === pattern,
  ).length;
}

/** An answer made from several entries counts only while every one of them is there, and is still his to share. */
export const usable = (answer: Read | null | undefined, checks: Check[]): boolean =>
  !!answer && answer.read.every((id) => checks.some((c) => c.id === id && !staysHere(c)));
