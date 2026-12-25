/** How things move over time. Counted from his entries each time and never saved, so a deleted entry is gone from here too. */
import { addDays, type LocalDate, weekday } from "../day";
import type { RecordOf } from "../records";
import { usable } from "./drives";
import { isPattern, type Pattern } from "./playbook";
import { enoughHours, moments, WINDOW } from "./tally";

type Check = RecordOf<"mood_checks">;
type Situation = RecordOf<"situations">;

const WEEK = 7;
export const MOST_WEEKS = 8;
/** One more or one less is no change. */
const CHANGE = 2;
export const MOST_MOVES = 4;

const between = <T extends { local_date: LocalDate; is_private?: boolean | null }>(all: T[], from: LocalDate, to: LocalDate) =>
  all.filter((e) => !e.is_private && e.local_date >= from && e.local_date <= to);
const count = (checks: Check[], side: "good" | "tough") => checks.filter((c) => c.side === side).length;

/** What the hard ones were about, the most frequent first. */
export function hardPatterns(checks: Check[]): { pattern: Pattern; times: number }[] {
  const found = new Map<Pattern, number>();
  for (const { side, review } of checks) {
    if (side === "tough" && isPattern(review?.pattern)) found.set(review.pattern, (found.get(review.pattern) ?? 0) + 1);
  }
  return [...found].map(([pattern, times]) => ({ pattern, times })).sort((a, b) => b.times - a.times);
}

export interface Move {
  pattern: Pattern;
  now: number;
  before: number;
}
/** The last 7 days next to the 7 before, the biggest change first. Nothing if he wrote in only one of them. */
export function moves(all: Check[], today: LocalDate): Move[] {
  const checks = moments(all);
  const now = between(checks, addDays(today, 1 - WEEK), today);
  const before = between(checks, addDays(today, 1 - 2 * WEEK), addDays(today, -WEEK));
  if (!now.length || !before.length) return [];
  const [here, there] = [now, before].map((list) => new Map(hardPatterns(list).map((p) => [p.pattern, p.times])));
  return [...new Set([...here.keys(), ...there.keys()])]
    .map((pattern) => ({ pattern, now: here.get(pattern) ?? 0, before: there.get(pattern) ?? 0 }))
    .filter((m) => Math.abs(m.now - m.before) >= CHANGE)
    .sort((a, b) => Math.abs(b.now - b.before) - Math.abs(a.now - a.before))
    .slice(0, MOST_MOVES);
}

export interface WeekLine {
  /** A Monday, and the Sunday after it, or today. */
  from: LocalDate;
  to: LocalDate;
  good: number;
  tough: number;
  /** What the hard ones were about most often. */
  top: Pattern | null;
  /** From writing something down to closing it. Null with fewer than three. */
  hours: number | null;
}
/** The newest first. A week without a word is left out. */
export function weeks(all: Check[], situations: Situation[], today: LocalDate): WeekLine[] {
  const checks = moments(all);
  const monday = addDays(today, -((weekday(today) + 6) % 7));
  return Array.from({ length: MOST_WEEKS }, (_, back) => addDays(monday, -back * WEEK)).flatMap((from) => {
    const sunday = addDays(from, WEEK - 1);
    const to = sunday < today ? sunday : today;
    const mine = between(checks, from, to);
    if (!mine.length) return [];
    return {
      from,
      to,
      good: count(mine, "good"),
      tough: count(mine, "tough"),
      top: hardPatterns(mine)[0]?.pattern ?? null,
      hours: enoughHours(between(situations, from, to)),
    };
  });
}

/** What Gemini noticed in that week, while everything it came from is still there. */
export const noticedIn = ({ from }: WeekLine, profiles: RecordOf<"profiles">[], checks: Check[]): string | null =>
  between(profiles, from, addDays(from, WEEK - 1)).findLast((p) => p.week?.noticed && usable(p.week, checks, profiles))?.week?.noticed ?? null;

/** Old situations met in a new way: a good entry about something that is usually hard. Null when there is none in the last two weeks. */
export function metCalmly(checks: Check[], today: LocalDate): { times: number; before: number | null } | null {
  const met = (list: Check[]) => moments(list).filter((c) => c.side === "good" && isPattern(c.review?.pattern)).length;
  const now = met(between(checks, addDays(today, 1 - WINDOW), today));
  const before = between(checks, addDays(today, 1 - 2 * WINDOW), addDays(today, -WINDOW));
  return now ? { times: now, before: before.length ? met(before) : null } : null;
}

/** What the card of a day goes by, in one line. Null when there is nothing. */
export function basedOn(checks: Check[], day: LocalDate): string | null {
  const yesterday = addDays(day, -1);
  const late = between(checks, yesterday, yesterday).length;
  const before = between(checks, addDays(day, -WINDOW), addDays(day, -2)).length;
  if (!late && !before) return null;
  const all = (n: number) => `${n} ${n === 1 ? "entry" : "entries"}`;
  const which = !late
    ? `${all(before)} in the last two weeks`
    : `${all(late)} yesterday${before ? ` and ${before} in the two weeks before` : ""}`;
  return `From ${which}.${late + before > 1 && before ? " The newest count most." : ""}`;
}

export interface DayLine {
  date: LocalDate;
  good: number;
  tough: number;
  /** What he felt, in the order he wrote it. */
  felt: string[];
}
/** Every day up to today, also the empty ones, the oldest first. */
export function lastDays(all: Check[], today: LocalDate, days = WINDOW): DayLine[] {
  const checks = moments(all);
  return Array.from({ length: days }, (_, i) => addDays(today, i + 1 - days)).map((date) => {
    const mine = between(checks, date, date);
    return { date, good: count(mine, "good"), tough: count(mine, "tough"), felt: [...new Set(mine.flatMap((c) => c.emotion ?? []))] };
  });
}
