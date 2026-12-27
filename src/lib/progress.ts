/**
 * What he can see of his own way: points, days, the EQ score and the hours that are hard.
 * All of it is counted from what he saved. Nothing is stored, private entries never count, and no feeling earns more than another.
 */
import { isPage, timed } from "./coach/journal";
import { moments } from "./coach/tally";
import { addDays, type LocalDate, localDate, type Part, partOfDay, weekday } from "./day";
import type { RecordOf, TableName } from "./records";
import { isMeeting } from "./situations";

type Counted = Extract<TableName, "mood_checks" | "situations" | "good_things" | "wins" | "evenings" | "daily_cards" | "activities">;
export type Everything = { [T in Counted]: RecordOf<T>[] };
type Situation = RecordOf<"situations">;

/** What earns points, in the words he reads. */
export const POINTS = {
  entry: ["An entry, good or tough", 10],
  good: ["One good thing", 10],
  card: ["Reading the morning card", 15],
  practice: ["Today's practice", 15],
  activity: ["Something that does me good", 15],
  evening: ["Closing the day", 25],
  cleared: ["Something hard, said, done or let go", 40],
  win: ["A win", 50],
} as const satisfies Record<string, readonly [string, number]>;

const open = <T extends { is_private?: boolean | null }>(all: T[]) => all.filter((one) => !one.is_private);
/** Closed by him, with a choice. What he only put aside has no time. */
const cleared = (s: Situation) => s.status === "closed" && !!s.choice && !!s.closed_at;

export function points(all: Everything): number {
  const times: Record<keyof typeof POINTS, number> = {
    entry: open(all.mood_checks).length,
    good: all.good_things.length,
    card: all.daily_cards.filter((c) => c.done_at).length,
    practice: all.daily_cards.filter((c) => c.practice_done).length,
    activity: all.activities.length,
    evening: open(all.evenings).length,
    cleared: open(all.situations).filter(cleared).length,
    win: all.wins.length,
  };
  return (Object.keys(POINTS) as (keyof typeof POINTS)[]).reduce((sum, key) => sum + times[key] * POINTS[key][1], 0);
}

const NAMES = ["Noticing", "Naming", "Pausing", "Choosing", "Speaking", "Letting go", "Steady", "Grounded", "Open", "Calm"];
export interface Level {
  n: number;
  name: string;
  from: number;
  next: number;
}
/** 0, 200, 500, 900, 1,400 and so on. */
const startOf = (n: number) => 50 * (n - 1) * (n + 2);
export function level(sum: number): Level {
  let n = 1;
  while (startOf(n + 1) <= sum) n++;
  return { n, name: NAMES[Math.min(n, NAMES.length) - 1], from: startOf(n), next: startOf(n + 1) };
}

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
export const ENOUGH_DAYS = 5;
export function fullWeeks(days: LocalDate[]): number {
  const found = new Map<LocalDate, number>();
  for (const day of days) found.set(monday(day), (found.get(monday(day)) ?? 0) + 1);
  return [...found.values()].filter((n) => n >= ENOUGH_DAYS).length;
}

export interface Eq {
  score: number;
  /** 0 to 25 each. Null: nothing to count yet. */
  parts: Record<"awareness" | "recovery" | "expression" | "reframing", number | null>;
}
const FULL = 25;
const A_DAY = 4;
const ENOUGH_CHECKS = 0.7;
const FULL_WINS = 4;
const HOUR_MS = 3_600_000;
const recoveryFor = (hours: number) => (hours <= 4 ? FULL : hours <= 24 ? 18 : hours <= 48 ? 10 : 4);

/** The score as it stood at that moment, over the days before it. Null before the fifth day. */
export function eq(all: Everything, timeZone: string, at: Date, { days = 14, least = ENOUGH_DAYS } = {}): Eq | null {
  const until = localDate(at, timeZone);
  const started = daysHere(all, timeZone).filter((d) => d <= until);
  if (started.length < least) return null;
  const from = addDays(until, 1 - days);
  const start = started[0] > from ? started[0] : from;
  const length = Math.round((Date.parse(until) - Date.parse(start)) / (24 * HOUR_MS)) + 1;
  const during = <T extends { local_date: LocalDate; created_at: string }>(list: T[]) =>
    list.filter((e) => e.local_date >= from && e.local_date <= until && Date.parse(e.created_at) <= at.getTime());

  const checks = during(open(all.mood_checks));
  const perDay = new Map<LocalDate, number>();
  // Days before he began count neither way: a page can be about one of them.
  for (const c of checks) if (c.local_date >= start) perDay.set(c.local_date, Math.min(A_DAY, (perDay.get(c.local_date) ?? 0) + 1));
  const done = [...perDay.values()].reduce((a, b) => a + b, 0) / (A_DAY * length);

  // Something still open counts by its age, so what he leaves lying is not hidden.
  const ended = (s: Situation) => (s.closed_at && Date.parse(s.closed_at) <= at.getTime() ? Date.parse(s.closed_at) : null);
  const age = (s: Situation) => ((ended(s) ?? at.getTime()) - Date.parse(s.created_at)) / HOUR_MS;
  const hard = during(open(all.situations)).filter((s) => !isMeeting(s) && (s.status === "open" || cleared(s)));
  const hours = hard.map(age).sort((a, b) => a - b);
  const meant = hard.filter((s) => (s.choice === "say" || s.choice === "do") && (ended(s) !== null || age(s) > 24));
  // A calm entry about something that used to be hard is a win, whether he kept it as one or not.
  const kept = during(all.wins);
  const calm = moments(checks).filter((c) => c.side === "good" && c.review?.pattern && !all.wins.some((w) => w.situation_id === c.id));
  const wins = kept.length + calm.length;

  const exact = {
    awareness: FULL * Math.min(1, done / ENOUGH_CHECKS),
    recovery: hours.length ? recoveryFor(hours[Math.floor(hours.length / 2)]) : null,
    expression: meant.length ? (FULL * meant.filter((s) => ended(s) !== null).length) / meant.length : null,
    reframing: wins || checks.some((c) => c.side === "tough") ? FULL * Math.min(1, wins / FULL_WINS) : null,
  };
  const there = Object.values(exact).filter((part) => part !== null);
  const round = (part: number | null) => (part === null ? null : Math.round(part));
  return {
    score: Math.round((there.reduce((a, b) => a + b, 0) / (FULL * there.length)) * 100),
    parts: {
      awareness: round(exact.awareness),
      recovery: exact.recovery,
      expression: round(exact.expression),
      reframing: round(exact.reframing),
    },
  };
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
