/**
 * Claude's monthly credit. Claude doesn't tell an app how much is left, so this adds up what each reply cost,
 * and he can set it right with the number from his billing page.
 */
import { addDays, lastMonthly, type LocalDate, monthDay, nextMonthly } from "../day";
import type { RecordOf } from "../records";

type Settings = Pick<RecordOf<"app_settings">, "credit"> | undefined;
type Use = Pick<RecordOf<"ai_use">, "local_date" | "ai" | "micros">;
export interface CreditInput {
  settings: Settings;
  uses: Use[];
  today: LocalDate;
}
/** In dollars. */
export interface Credit {
  amount: number;
  day: number;
  used: number;
  /** 0 to 1. */
  share: number;
  /** The day of the last credit, and of the next. */
  from: LocalDate;
  next: LocalDate;
  /** The day it runs out at this pace. Null when it lasts until the next credit. */
  lasts: LocalDate | null;
}

/** What his plan gives, until he sets it himself. */
const CREDIT = { amount: 100, day: 21 };
const DOLLAR = 1_000_000;
const DAY_MS = 86_400_000;
const daysFrom = (from: LocalDate, to: LocalDate) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

const between = (uses: Use[], from: LocalDate, before: LocalDate) =>
  uses.filter((u) => u.ai === "claude" && u.local_date >= from && u.local_date < before);
const sum = (uses: Use[]) => uses.reduce((n, u) => n + (u.micros ?? 0), 0);

export function creditNow({ settings, uses, today }: CreditInput): Credit {
  const { amount, day } = { ...CREDIT, ...settings?.credit };
  const said = settings?.credit?.said;
  const [from, next] = [lastMonthly(today, day), nextMonthly(today, day)];
  const mine = between(uses, from, next);
  const more = said?.from === from ? said.micros : 0;
  const micros = sum(mine) + more;
  const used = Math.min(amount, Math.max(0, micros / DOLLAR));
  const first = mine.map((u) => u.local_date).sort()[0];
  let lasts: LocalDate | null = null;
  if (used > 0) {
    const days = daysFrom(first ?? from, today) + 1;
    // What he added from his billing page came at any time since the credit, not in the days that the app has counted.
    const pace = more > 0 ? more / DOLLAR / (daysFrom(from, today) + 1) + sum(mine) / DOLLAR / days : used / days;
    const end = addDays(today, Math.min(366, Math.floor((amount - used) / pace)));
    if (end < addDays(next, -1)) lasts = end;
  }
  return { amount, day, used, share: used / amount, from, next, lasts };
}

/** What to save when he says what his billing page shows. It counts for this month of the credit only. */
export function saidUsed({ uses, today }: CreditInput, { used, amount, day }: { used: number; amount: number; day: number }) {
  const [from, next] = [lastMonthly(today, day), nextMonthly(today, day)];
  return { credit: { amount, day, said: { from, micros: Math.round(used * DOLLAR) - sum(between(uses, from, next)) } } };
}

/** What Claude cost in the seven days that end on that Sunday. */
export const weekUse = (uses: Use[], sunday: LocalDate): number => sum(between(uses, addDays(sunday, -6), addDays(sunday, 1))) / DOLLAR;

const dollars = (n: number) => (n < 1 ? "less than $1" : `$${Math.round(n)}`);
const about = (n: number) => (n === 0 ? "Nothing" : n < 1 ? "Less than $1" : `About ${dollars(n)}`);
export const usedLine = ({ used, amount, next }: Credit): string =>
  `${about(used)} of $${amount} used${used ? "" : " yet"}. New credit on ${monthDay(next)}.`;
export const sumLine = ({ used, amount, from }: Credit, thisWeek: number): string =>
  `${about(thisWeek)} this week, ${dollars(used)} of $${amount} since ${monthDay(from)}.`;
export const paceLine = ({ lasts, next }: Credit): string =>
  lasts ? `At this pace it is used up around ${monthDay(lasts)}.` : `At this pace it lasts until the new credit on ${monthDay(next)}.`;
/** For the card on Sunday, which can stay for days. */
export function weekLine(now: CreditInput, sunday: LocalDate): string {
  const credit = creditNow(now);
  const week = weekUse(now.uses, sunday);
  // The new credit came after that week, so its sum says nothing about it.
  if (credit.from > sunday) return `${about(week)} in the week to ${monthDay(sunday)}.`;
  return credit.share < 1 ? `${sumLine(credit, week)} ${paceLine(credit)}` : sumLine(credit, week);
}
