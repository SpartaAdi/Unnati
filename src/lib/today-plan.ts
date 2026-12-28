import { clockLabel, eveningDate, localDate, localMinutes } from "./day";
import { EARLY, EVENING_SLOT, type Times } from "./reminders/slots";

/** Unread by now, the morning card makes room for the day. */
const NOON = 12 * 60;

export type Card = "morning" | "check" | "evening";

/** The one card that is open now, and when the next one comes. Missed ones are never mentioned. */
export function todayPlan(input: {
  now: Date;
  timeZone: string;
  times: Times;
  hasCard: boolean;
  cardDone: boolean;
  /** When today's entries were written. */
  checks: string[];
  eveningDone: boolean;
}): { open: Card | null; next: string | null } {
  const { now, timeZone, times, hasCard, cardDone, checks, eveningDone } = input;
  const minute = localMinutes(now, timeZone);
  const afterMidnight = eveningDate(now, timeZone) !== localDate(now, timeZone);
  if (afterMidnight || minute >= times[EVENING_SLOT]) return { open: eveningDone ? null : "evening", next: null };

  const next = clockLabel(times.find((t) => t !== null && t > minute)!);
  if (hasCard && !cardDone && minute < NOON) return { open: "morning", next };
  const slot = times.findLast((t) => t !== null && t <= minute);
  if (slot == null) return { open: null, next };
  const last = Math.max(-Infinity, ...checks.map((c) => localMinutes(new Date(c), timeZone)));
  return last >= slot - EARLY ? { open: null, next } : { open: "check", next };
}
