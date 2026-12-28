/** Counting, on the device, from his own entries: what keeps coming up, what helps, and what tomorrow should be about. */
import { addDays, type LocalDate } from "../day";
import type { ContentOf, RecordOf } from "../records";
import {
  CHOICE_KEYS,
  type Choice,
  isPattern,
  isStep,
  nextTime,
  type Pattern,
  patternOf,
  type Place,
  PLAYBOOK,
  type Step,
  STEP_KEYS,
  STEPS,
} from "./playbook";
import { soundsUnsafe } from "./safety";

type Check = RecordOf<"mood_checks">;
type Situation = RecordOf<"situations">;
interface Try<K> {
  option: K;
  helped: boolean;
}

/** A day later an entry weighs 35% less: with one a day, the last two days are more than half of it all. */
const FADE = 0.65;
export const WINDOW = 14;
const DAY_MS = 86_400_000;

/** An option nobody tried counts as one in two, so it still gets its turn. */
export const chance = (helped: number, tried: number) => (helped + 1) / (tried + 2);
/** Best first. */
export function bestFirst<K extends string>(options: readonly K[], tries: Try<K>[]): K[] {
  const score = (option: K) => {
    const mine = tries.filter((t) => t.option === option);
    return chance(mine.filter((t) => t.helped).length, mine.length);
  };
  return [...options].sort((a, b) => score(b) - score(a)); // a tie keeps the given order
}

const stepTries = (checks: Check[]): Try<Step>[] =>
  checks.flatMap(({ review }) =>
    review && isStep(review.step) && review.lighter !== null ? [{ option: review.step, helped: review.lighter }] : [],
  );

export const stepOrder = (checks: Check[]): Step[] => bestFirst(STEP_KEYS, stepTries(checks));

export function whatHelps(checks: Check[]): { step: Step; helped: number; tried: number }[] {
  const tries = stepTries(checks);
  return stepOrder(checks)
    .map((step) => {
      const mine = tries.filter((t) => t.option === step);
      return { step, helped: mine.filter((t) => t.helped).length, tried: mine.length };
    })
    .filter((s) => s.tried);
}

/** A way out "helped" when it closed the situation within a day. */
export function choiceOrder(pattern: Pattern | null, situations: Situation[], checks: Check[]): Choice[] {
  const first = pattern ? PLAYBOOK[pattern].first : "say";
  const order = [first, ...CHOICE_KEYS.filter((c) => c !== first)];
  const about = new Map(checks.map((c) => [c.id, c.review?.pattern]));
  const tries = situations.flatMap((s): Try<Choice>[] => {
    if (!s.choice || s.is_private || !pattern || about.get(s.mood_check_id ?? "") !== pattern) return [];
    const took = s.closed_at ? Date.parse(s.closed_at) - Date.parse(s.created_at) : Infinity;
    return [{ option: s.choice, helped: s.status === "closed" && took <= DAY_MS }];
  });
  return bestFirst(order, tries);
}

export interface Coming {
  pattern: Pattern;
  /** Only the hard ones weigh. Newer and stronger entries weigh more. */
  weight: number;
  count: number;
  handled: number;
  /** Where most of them happen, if it is clearly one place. */
  place: Place | null;
}

/** Private, kept here by him, or once about danger: nothing about it leaves the device, not even that it was. */
export const staysHere = ({ is_private, review }: Pick<Check, "is_private" | "review">): boolean => is_private || !!review?.kept || !!review?.danger;

/** The entries and answers behind the AI's words are all still there, and still to be shared. */
export const usable = (answer: { read?: string[] } | null | undefined, checks: Check[], talk: RecordOf<"talk">[] = []): boolean =>
  !!answer?.read?.every((id) => checks.some((c) => c.id === id && !staysHere(c)) || talk.some((t) => t.id === id && t.answer));

/** What he wrote to feel better is about a moment that is there already. So it is not one more, good or tough. */
export const moments = <T extends Pick<Check, "source">>(checks: T[]): T[] => checks.filter((c) => c.source !== "activity");

export function topPatterns(checks: Check[], today: LocalDate, days = WINDOW): Coming[] {
  const from = addDays(today, 1 - days);
  const found = new Map<Pattern, Coming & Record<Place, number>>();
  for (const { review, side, local_date, is_private } of moments(checks)) {
    if (is_private || !review || !isPattern(review.pattern) || local_date < from) continue;
    const { pattern, place, strength } = review;
    const row = found.get(pattern) ?? { pattern, weight: 0, count: 0, handled: 0, place: null, work: 0, home: 0 };
    const age = Math.max(0, (Date.parse(today) - Date.parse(local_date)) / DAY_MS);
    row.count++;
    if (side === "good") row.handled++;
    else row.weight += (strength ?? 1) * FADE ** age;
    if (place) row[place]++;
    found.set(pattern, row);
  }
  return [...found.values()]
    .map(({ work, home, ...row }) => ({
      ...row,
      place: work > row.count / 2 ? ("work" as const) : home > row.count / 2 ? ("home" as const) : null,
    }))
    .sort((a, b) => b.weight - a.weight || b.count - a.count);
}

/** Reading more than this would keep him waiting. */
const ROOM_TO_READ = 15_000;
/** What he told in long texts, one paragraph at a time: what comes up in the most of them first. */
export function likeliest(texts: string[], read: (text: string) => string | null): Pattern[] {
  const times = new Map<Pattern, number>();
  let room = ROOM_TO_READ;
  for (const part of texts.flatMap((text) => text.split(/\n+/))) {
    const words = part.trim().slice(0, room);
    if (!words) continue;
    room -= words.length;
    const pattern = read(words);
    if (isPattern(pattern)) times.set(pattern, (times.get(pattern) ?? 0) + 1);
  }
  return [...times].sort((a, b) => b[1] - a[1]).map(([pattern]) => pattern);
}

/** ", mostly at work", or ", at work" when it was only once. */
export const whereText = (times: number, place: Place | null) =>
  place ? `, ${times > 1 ? "mostly " : ""}at ${place}` : "";

export type CardText = { [K in "feel" | "remember" | "watch_emotion" | "watch_how"]: string };
type Plan = Pick<ContentOf<"sprints">, "feeling_shifts"> & Partial<Pick<ContentOf<"sprints">, "belief_shifts">>;

const short = (text: string) => ([...text].length > 140 ? `${[...text].slice(0, 140).join("").trimEnd()}…` : text);

/** What he wrote for this pattern in his 30-day plan, or the playbook's words. */
export const planFor = (pattern: Pattern, sprint: Plan | null): string =>
  sprint?.feeling_shifts?.find((s) => patternOf(s) === pattern)?.how?.trim() || nextTime(pattern);

/** The truer thought next to that line of his plan. The two stand at the same place in both lists. */
const truerFor = (pattern: Pattern, sprint: Plan | null): string | undefined => {
  const at = sprint?.feeling_shifts?.findIndex((s) => patternOf(s) === pattern) ?? -1;
  return sprint?.belief_shifts?.[at]?.to.trim() || undefined;
};

/** What came up most lately, else the first thing in his plan. `today` is the last day that counts. */
export const mostly = (checks: Check[], sprint: Plan | null, today: LocalDate): Pattern | null =>
  topPatterns(checks.filter((c) => c.local_date <= today), today).find((p) => p.weight > 0)?.pattern ??
  sprint?.feeling_shifts?.map(patternOf).find(isPattern) ??
  null;

/** The next morning's card, without asking anyone. `today` is the day before it. */
export function tomorrow(input: {
  checks: Check[];
  situations: Situation[];
  wins: RecordOf<"wins">[];
  goodThings: RecordOf<"good_things">[];
  sprint: Plan | null;
  today: LocalDate;
}): CardText {
  const { situations, sprint, today } = input;
  // Only what was there the evening before, so the card does not change while its day goes on.
  const until = <T extends { local_date: LocalDate }>(list: T[]) => list.filter((e) => e.local_date <= today);
  const [checks, wins, goodThings] = [until(input.checks), until(input.wins), until(input.goodThings)];
  const pattern = mostly(checks, sprint, today);

  const recent = goodThings.findLast(
    (g) => g.note && g.local_date >= addDays(today, 1 - WINDOW) && !soundsUnsafe(g.note),
  )?.note;
  const about = new Map(checks.map((c) => [c.id, c.review?.pattern ?? null]));
  const linked = new Map(situations.map((s) => [s.id, about.get(s.mood_check_id ?? "") ?? null]));
  const same = wins.findLast((w) => {
    const from = w.situation_id ?? "";
    return w.note && pattern && (linked.get(from) ?? about.get(from)) === pattern && !soundsUnsafe(w.note);
  });
  const play = pattern && PLAYBOOK[pattern];
  const truer = (pattern && truerFor(pattern, sprint)) ?? play?.belief.to;
  return {
    feel: play ? play.shift.to : "Calm",
    remember: short(same?.note ?? recent ?? truer ?? "One calm sentence is enough."),
    watch_emotion: play ? play.shift.from : "Tense",
    watch_how: play || stepTries(checks).length ? STEPS[stepOrder(checks)[0]].how : "Drop your shoulders and breathe out slowly, twice.",
  };
}

const ENOUGH_TO_SAY = 3;
/** The middle one of how long they took to close, in hours. Null when too few are closed to say anything. */
export function enoughHours(situations: Situation[]): number | null {
  const hours = situations
    .filter((s) => s.choice && s.closed_at && !s.is_private)
    .map((s) => (Date.parse(s.closed_at!) - Date.parse(s.created_at)) / 3_600_000)
    .sort((a, b) => a - b);
  return hours.length < ENOUGH_TO_SAY ? null : hours[Math.floor(hours.length / 2)];
}

/**
 * How many hours something hard usually stays with him before it is closed, in the last two weeks
 * and in the two weeks before. The one number this app is for.
 */
export function carried(situations: Situation[], today: LocalDate): { hours: number; before: number | null } | null {
  const middle = (from: LocalDate, to: LocalDate) => enoughHours(situations.filter((s) => s.local_date > from && s.local_date <= to));
  const start = addDays(today, -WINDOW);
  const hours = middle(start, today);
  return hours === null ? null : { hours, before: middle(addDays(start, -WINDOW), start) };
}

/** "2 good, 1 tough. Not heard came up twice." Nothing at all when there is nothing to count. */
export function daySummary(all: Check[]): string {
  if (!all.length) return "Nothing written today, and that's fine.";
  const checks = moments(all).filter((c) => !c.is_private);
  if (!checks.length) return "";
  const count = (side: Check["side"]) => checks.filter((c) => c.side === side).length;
  const sides = [count("good") && `${count("good")} good`, count("tough") && `${count("tough")} tough`].filter(Boolean);
  const times = new Map<Pattern, number>();
  for (const { review } of checks) {
    if (isPattern(review?.pattern)) times.set(review.pattern, (times.get(review.pattern) ?? 0) + 1);
  }
  const [most] = [...times].sort((a, b) => b[1] - a[1]);
  const again = most && most[1] > 1 ? ` ${PLAYBOOK[most[0]].name} came up ${most[1] === 2 ? "twice" : `${most[1]} times`}.` : "";
  return `${sides.join(", ")}.${again}`;
}
