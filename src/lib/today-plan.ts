import { eveningDate, hourLabel, localDate, localMinutes } from "./day";

/** When to check in, in minutes since midnight. The evening is its own thing. */
export const CHECK_TIMES = [10 * 60, 14 * 60, 18 * 60];
export const EVENING = 21 * 60;
/** Something written this long before a check-in counts as that check-in. */
const EARLY = 60;
/** Unread by now, the morning card makes room for the day. */
const NOON = 12 * 60;

export type Card = "morning" | "check" | "evening";

/** The one card that is open now, and when the next one comes. Missed ones are never mentioned. */
export function todayPlan(input: {
  now: Date;
  timeZone: string;
  hasCard: boolean;
  cardDone: boolean;
  /** When today's entries were written. */
  checks: string[];
  eveningDone: boolean;
}): { open: Card | null; next: string | null } {
  const { now, timeZone, hasCard, cardDone, checks, eveningDone } = input;
  const minute = localMinutes(now, timeZone);
  const afterMidnight = eveningDate(now, timeZone) !== localDate(now, timeZone);
  if (afterMidnight || minute >= EVENING) return { open: eveningDone ? null : "evening", next: null };

  const upcoming = [...CHECK_TIMES, EVENING].find((t) => t > minute)!;
  const next = hourLabel(upcoming);
  if (hasCard && !cardDone && minute < NOON) return { open: "morning", next };
  const slot = CHECK_TIMES.findLast((t) => t <= minute);
  if (slot === undefined) return { open: null, next };
  const last = Math.max(-Infinity, ...checks.map((c) => localMinutes(new Date(c), timeZone)));
  return last >= slot - EARLY ? { open: null, next } : { open: "check", next };
}
