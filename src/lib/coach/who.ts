/** Who answers him: Claude, Gemini or nobody. Each function gives the fields to save, and the settings are the same on every device. */
import { addDays, type LocalDate } from "../day";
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

/** `gemini_since` goes along, because an older copy of the app goes by it. */
export const choose = (who: Who, saved: Settings, at: string): Change =>
  who === "nobody"
    ? { gemini_since: null, gemini_answered_at: at }
    : { gemini_since: saved?.gemini_since ?? at, gemini_answered_at: at, ai: { who, instead: null } };

export const switchTo = (who: Who, until: LocalDate): Change => ({ ai: { who: "claude", instead: { who, until, why: "chosen" } } });
export const backNow = (): Change => ({ ai: { who: "claude", instead: null } });

/** The new credit can come some hours after the day began here. So long, Claude is asked again each day. */
const LATE_DAYS = 3;
/** Claude said that the credit is used up. Then that is true, whatever was counted. */
export function emptyNow(now: CreditInput): Change {
  const { amount, day, from, next } = creditNow(now);
  const late = now.today < addDays(from, LATE_DAYS);
  const ai: Change["ai"] = { who: "claude", instead: { who: "gemini", until: late ? addDays(now.today, 1) : next, why: "empty" } };
  return late ? { ai } : { ai, ...saidUsed(now, { used: amount, amount, day }) };
}
