/** Who answers him: Claude, Gemini or nobody. Each function gives the fields to save, and the settings are the same on every device. */
import { addDays, lastMonthly, type LocalDate, nextMonthly } from "../day";
import type { Ai, RecordOf } from "../records";
import { creditNow, type CreditInput, saidUsed } from "./credit";

type Settings = Partial<RecordOf<"app_settings">> | undefined;
type Change = Partial<RecordOf<"app_settings">>;
export type Who = Ai | "nobody";
export const AI_NAME: Record<Ai, string> = { claude: "Claude", gemini: "Gemini" };

/** What he chose for good. */
export function chosen(saved: Settings): Who {
  // Only a No that he gave. Nothing saved yet is no No.
  if (saved?.gemini_answered_at && !saved.gemini_since) return "nobody";
  return saved?.ai?.who ?? "claude";
}

/** Who answers today. In Claude's place for a while, until its next credit. */
export function answering(saved: Settings, today: LocalDate): Who {
  const who = chosen(saved);
  const instead = saved?.ai?.instead;
  return who === "claude" && instead && today < instead.until ? instead.who : who;
}

/** The notices he closed, without those that can be news again. */
const reopened = (saved: Settings, again: (key: string) => boolean): Change =>
  saved?.closed?.some(again) ? { closed: saved.closed.filter((key) => !again(key)) } : {};
const saysEmpty = (key: string) => /^(?:empty|late):/.test(key);

/** `gemini_since` goes along, because an older copy of the app goes by it. */
export const choose = (who: Who, saved: Settings, at: string): Change =>
  who === "nobody"
    ? { gemini_since: null, gemini_answered_at: at }
    : { gemini_since: saved?.gemini_since ?? at, gemini_answered_at: at, ai: { who, instead: null }, ...reopened(saved, saysEmpty) };

export const switchTo = (who: Who, until: LocalDate): Change => ({ ai: { who: "claude", instead: { who, until, why: "chosen" } } });
export const backNow = (): Change => ({ ai: { who: "claude", instead: null } });

/** The new credit can come some hours after the day began here. So long, Claude is asked again each day. */
const LATE_DAYS = 3;
export const maybeLate = (today: LocalDate, from: LocalDate) => today < addDays(from, LATE_DAYS);
const askAgain = (today: LocalDate, day: number): LocalDate =>
  maybeLate(today, lastMonthly(today, day)) ? addDays(today, 1) : nextMonthly(today, day);

/** Claude said that the credit is used up. Then that is true, whatever was counted. */
export function emptyNow(now: CreditInput): Change {
  const { amount, day, from } = creditNow(now);
  const ai: Change["ai"] = { who: "claude", instead: { who: "gemini", until: askAgain(now.today, day), why: "empty" } };
  return maybeLate(now.today, from) ? { ai } : { ai, ...saidUsed(now, { used: amount, amount, day }) };
}

/** What he reads on his billing page. That can bring Claude back, or move the day it comes back. */
export function setRight(now: CreditInput & { settings: Settings }, said: Parameters<typeof saidUsed>[1]): Change {
  const { settings, today } = now;
  const share = (said.used / said.amount) * 100;
  const change: Change = {
    ...saidUsed(now, said),
    ...reopened(settings, (key) => (saysEmpty(key) ? share < 100 : /^9\d:/.test(key) && share < parseInt(key))),
  };
  const ai = settings?.ai;
  if (!ai?.instead || ai.instead.until <= today) return change;
  const left = ai.instead.why === "empty" && share < 100;
  const until = ai.instead.why === "empty" ? askAgain(today, said.day) : nextMonthly(today, said.day);
  return { ...change, ai: { ...ai, instead: left ? null : { ...ai.instead, until } } };
}
