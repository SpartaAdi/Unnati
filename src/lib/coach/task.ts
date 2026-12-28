/** The one task of a day, at home or at work. It always has a small version, and that counts like the big one. */
import type { LocalDate } from "../day";
import type { RecordOf } from "../records";
import { ABILITIES, type Ability, focusOf, PATTERN_ABILITY } from "./abilities";
import type { Pattern } from "./playbook";

type Card = RecordOf<"daily_cards">;
export interface Task {
  full: string;
  small: string;
}
export type TaskSaid = "full" | "small" | "no";
/** For a task without a small version of its own. */
export const JUST_BEGIN = "Do only the first five minutes of it.";

const DAY_MS = 86_400_000;
const dayNumber = (date: LocalDate) => Math.round(Date.parse(date) / DAY_MS);
const OWN = Object.values(ABILITIES).flatMap((a) => a.tasks.map(([full, small]) => ({ full, small })));

/** His own first, then the AI's, then one of the app's, another each day. */
export function taskFor(input: {
  saved: Pick<Card, "focus"> | undefined;
  /** The AI's advice for this day. */
  coach: { focus?: string | null; small?: string | null } | null | undefined;
  sprint: (NonNullable<Parameters<typeof focusOf>[0]> & Partial<Pick<RecordOf<"sprints">, "daily_actions">>) | null;
  /** What came up most. */
  pattern: Pattern | null;
  date: LocalDate;
  /** An ability that needs care comes first. */
  care?: Ability | null;
}): Task {
  const { saved, coach, sprint, pattern, date, care } = input;
  const his = saved?.focus?.trim();
  const theirs = coach?.focus?.trim();
  if (his && his !== theirs) {
    const [first, small] = sprint?.daily_actions ?? [];
    return { full: his, small: (first === his && small) || OWN.find((t) => t.full === his)?.small || JUST_BEGIN };
  }
  if (theirs) return { full: theirs, small: coach?.small?.trim() || JUST_BEGIN };
  const focus = focusOf(sprint);
  const from = care ? [care] : focus.length ? focus : [pattern ? PATTERN_ABILITY[pattern] : "speak_up"];
  // One of each in turn, so that he does not have the same ability for three days.
  const tasks = ABILITIES[from[0] as Ability].tasks.flatMap((_, i) => from.map((a) => ABILITIES[a as Ability].tasks[i]));
  const [full, small] = tasks[dayNumber(date) % tasks.length];
  return { full, small };
}

/** What he said about it. Before 28 December 2026 a card had a practice instead. */
export const taskSaid = (card: Partial<Pick<Card, "task_done" | "practice_done">> | undefined): TaskSaid | null =>
  card?.task_done ?? (card?.practice_done === true ? "full" : card?.practice_done === false ? "no" : null);

/** The days he did it, the oldest first. */
const didOn = (cards: Card[], today: LocalDate): LocalDate[] =>
  [...new Set(cards.filter((c) => c.local_date <= today && ["full", "small"].includes(taskSaid(c) ?? "")).map((c) => c.local_date))].sort();

/** Two days in a row without it. */
const STOP = 2;
const between = (from: LocalDate, to: LocalDate) => dayNumber(to) - dayNumber(from) - 1;

/** Then the small one stands there first, and nothing else is said. Someone who never began has not stopped. */
export function stopped(cards: Card[], today: LocalDate): boolean {
  const last = didOn(cards, today).at(-1);
  return !!last && between(last, today) >= STOP;
}

/** How many days he was away the last time, and the time before if that was not shorter. Null while he is away. */
export function backFaster(cards: Card[], today: LocalDate): { days: number; before: number | null } | null {
  if (stopped(cards, today)) return null;
  const days = didOn(cards, today);
  const stops = days.slice(1).flatMap((day, i) => {
    const away = between(days[i], day);
    return away >= STOP ? [away] : [];
  });
  const last = stops.at(-1);
  if (last === undefined) return null;
  const before = stops.at(-2);
  return { days: last, before: before !== undefined && before >= last ? before : null };
}

/** The tasks of the last days and what he said about each, the newest first. */
export const lastTasks = (cards: Card[], today: LocalDate, days: number): { ago: number; task: string; said: TaskSaid | null }[] =>
  [...cards]
    .sort((a, b) => b.local_date.localeCompare(a.local_date))
    .flatMap((c) => {
      const task = (c.focus ?? c.coach?.focus)?.trim();
      const ago = dayNumber(today) - dayNumber(c.local_date);
      return task && ago >= 0 && ago < days ? [{ ago, task, said: taskSaid(c) }] : [];
    });

