/** Once a week: which Sunday it is about, and whether a reminder should come at a better time. */
import { addDays, eveningDate, type LocalDate, localMinutes, weekday } from "../day";
import type { ContentOf, RecordOf } from "../records";
import { type Times, timesProblem } from "../reminders/slots";
import { timed } from "./journal";
import { moments, WINDOW } from "./tally";

type Check = RecordOf<"mood_checks">;
type Evening = Pick<RecordOf<"evenings">, "local_date">;
type Profile = RecordOf<"profiles">;

/** The newest Sunday that is over, or that he has closed. */
export function lastSunday(now: Date, timeZone: string, evenings: Evening[]): LocalDate {
  const day = eveningDate(now, timeZone);
  const back = weekday(day);
  if (back > 0) return addDays(day, -back);
  return evenings.some((e) => e.local_date === day) ? day : addDays(day, -7);
}

/** From Monday to that Sunday. Private entries are never counted. */
export const weekOf = (sunday: LocalDate, checks: Check[]): Check[] => {
  const before = addDays(sunday, -7);
  return checks.filter((c) => c.local_date > before && c.local_date <= sunday && !c.is_private && !!c.note?.trim());
};

/** A weekly review has no scores and no patterns, so the last row alone says little. */
export function newest<K extends "pillar_scores" | "patterns">(profiles: Profile[], field: K): ContentOf<"profiles">[K] {
  const has = (value: unknown) => (Array.isArray(value) ? value.length > 0 : !!value);
  return profiles.findLast((p) => has(p[field]))?.[field] ?? null;
}

/** The row that holds what was said about that Sunday. A setup or new scores on the same day have their own. */
export const rowOf = (profiles: Profile[], sunday: LocalDate): Profile | undefined =>
  profiles.find((p) => p.local_date === sunday && (p.week || p.beliefs?.length || p.interview?.length));

/** The AI has said what it adds up to. A row from the app before 28 December 2026 has `read` too, but none of the rest. */
export const isAnswered = (week: ContentOf<"profiles">["week"] | undefined): boolean => !!week?.read && Array.isArray(week.closed);

export interface BetterTime {
  /** Which check-in moves. Never the evening. */
  slot: 0 | 1 | 2;
  to: number;
  /** When the hard moments come, to the half hour. */
  around: number;
}
const SPAN = 120;
const ENOUGH = 4;
const DAYS = 3;
const HOUR = 60;

/**
 * Four or more hard moments within two hours, on several days, with no reminder in between.
 * What he wrote in the hour after a reminder is left out, because the reminder brought it up.
 */
export function betterTime(checks: Check[], times: Times, today: LocalDate, timeZone: string): BetterTime | null {
  const from = addDays(today, 1 - WINDOW);
  const kept = times.filter((t) => t !== null);
  const hard = timed(moments(checks))
    // The evening brings things up itself.
    .filter((c) => c.side === "tough" && c.source !== "evening" && !c.is_private)
    .filter((c) => c.local_date >= from && c.local_date <= today)
    .map((c) => ({ day: c.local_date, minute: localMinutes(new Date(c.created_at), timeZone) }))
    .filter(({ minute }) => !kept.some((t) => minute >= t && minute < t + HOUR))
    .sort((a, b) => a.minute - b.minute);
  let most: typeof hard = [];
  for (const [i, first] of hard.entries()) {
    const near = hard
      .slice(i)
      .filter(({ minute }) => minute - first.minute <= SPAN && !kept.some((t) => t > first.minute && t <= minute));
    if (near.length > most.length && new Set(near.map((n) => n.day)).size >= DAYS) most = near;
  }
  if (most.length < ENOUGH) return null;
  const middle = (most[Math.floor((most.length - 1) / 2)].minute + most[Math.floor(most.length / 2)].minute) / 2;
  const around = Math.round(middle / 30) * 30;
  const away = (slot: BetterTime["slot"]) => Math.abs(times[slot]! - around);
  // One he removed is not brought back this way.
  const [slot] = ([0, 1, 2] as const).filter((s) => times[s] !== null).sort((a, b) => away(a) - away(b));
  if (slot === undefined) return null;
  const to = around - 30;
  const moved = times.with(slot, to) as Times;
  return to === times[slot] || timesProblem(moved) ? null : { slot, to, around };
}
