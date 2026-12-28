/**
 * What he can see of his own way: the days he was here and the hours that are hard.
 * All of it is counted from what he saved. Nothing is stored, and private entries never count.
 */
import { isPage, timed } from "./coach/journal";
import { moments } from "./coach/tally";
import { addDays, type LocalDate, localDate, type Part, partOfDay, weekday } from "./day";
import type { RecordOf, TableName } from "./records";

type Counted = Extract<TableName, "mood_checks" | "situations" | "good_things" | "wins" | "evenings" | "daily_cards" | "activities">;
export type Everything = { [T in Counted]: RecordOf<T>[] };

const open = <T extends { is_private?: boolean | null }>(all: T[]) => all.filter((one) => !one.is_private);

type Days = Pick<Everything, "mood_checks" | "good_things" | "evenings" | "activities">;
/** Every day he wrote something, did something for himself or closed, the oldest first. */
export const activeDays = (all: Days): LocalDate[] =>
  [...new Set([...open(all.mood_checks), ...all.good_things, ...open(all.evenings), ...all.activities].map((e) => e.local_date))].sort();

/** The days he was here. A page from his journal can be about a day long before that. */
export const daysHere = (all: Days, timeZone: string): LocalDate[] =>
  activeDays({ ...all, mood_checks: all.mood_checks.map((c) => (isPage(c) ? { ...c, local_date: localDate(new Date(c.created_at), timeZone) } : c)) });

const monday = (date: LocalDate) => addDays(date, -((weekday(date) + 6) % 7));
const WEEK = [0, 1, 2, 3, 4, 5, 6];
/** This week, Monday first. */
export const week = (days: LocalDate[], today: LocalDate): boolean[] => WEEK.map((n) => days.includes(addDays(monday(today), n)));

/** Two days off are part of a full week. */
const ENOUGH_DAYS = 5;
export function fullWeeks(days: LocalDate[]): number {
  const found = new Map<LocalDate, number>();
  for (const day of days) found.set(monday(day), (found.get(monday(day)) ?? 0) + 1);
  return [...found.values()].filter((n) => n >= ENOUGH_DAYS).length;
}

export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const PARTS: Part[] = ["morning", "afternoon", "evening", "night"];
export interface HardTimes {
  /** Monday first. */
  cells: Record<Part, number[]>;
  most: string;
  good: number;
  tough: number;
}
const HARD_DAYS = 30;
const LEAST_HARD = 5;

/** When the hard moments of the last 30 days came. */
export function hardTimes(checks: RecordOf<"mood_checks">[], today: LocalDate, timeZone: string): HardTimes | null {
  const from = addDays(today, -HARD_DAYS);
  const lately = timed(moments(open(checks))).filter((c) => c.side && c.local_date <= today && c.local_date > from);
  const tough = lately.filter((c) => c.side === "tough");
  if (tough.length < LEAST_HARD) return null;
  const cells = Object.fromEntries(PARTS.map((part) => [part, WEEK.map(() => 0)])) as HardTimes["cells"];
  for (const c of tough) cells[partOfDay(new Date(c.created_at), timeZone)][(weekday(c.local_date) + 6) % 7]++;

  const sum = (all: number[]) => all.reduce((a, b) => a + b, 0);
  const onDay = (n: number) => sum(PARTS.map((p) => cells[p][n]));
  const most = (() => {
    const part = PARTS.find((p) => sum(cells[p]) > tough.length / 2);
    const day = WEEK.find((n) => onDay(n) > tough.length / 2);
    if (part && day !== undefined) {
      // Most on Mondays and most in the morning does not make it Monday mornings.
      if (cells[part][day] > tough.length / 2) return `Mostly on ${DAY_NAMES[day]} ${part}s.`;
      if (onDay(day) > sum(cells[part])) return `Mostly on ${DAY_NAMES[day]}s.`;
    }
    return part
        ? `Mostly ${part === "night" ? "at night" : `in the ${part}`}.`
        : day !== undefined
          ? `Mostly on ${DAY_NAMES[day]}s.`
          : "No clear time so far.";
  })();
  return { cells, most, good: lately.length - tough.length, tough: tough.length };
}
