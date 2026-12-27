/**
 * What the app counts by itself, for a request to an AI: numbers, labels, and feelings in his own words.
 * The shape is closed on both ends: `digest` can only make this, and the server refuses anything else.
 */
import { addDays, type LocalDate } from "../day";
import type { Pillar, RecordOf } from "../records";
import { isMeeting } from "../situations";
import { isPattern, isStep, type Pattern, type Place, PLAYBOOK, type Step, STEPS } from "./playbook";
import { soundsUnsafe } from "./safety";
import { PILLAR_KEYS, PILLARS, sprintDay } from "./sprint";
import { carried, moments, topPatterns, whatHelps, whereText, WINDOW } from "./tally";
import { hardPatterns, MOST_MOVES, MOST_WEEKS, type Move, moves, type WeekLine, weeks } from "./timeline";

export interface Digest {
  good: number;
  tough: number;
  today: { good: number; tough: number };
  /** Today and yesterday. `other`: hard moments that fit none of the patterns. */
  lately: { good: number; tough: number; came_up: { pattern: Pattern; times: number }[]; other: number };
  /** The last 7 days next to the 7 before. */
  moves: Move[];
  /** The newest first. */
  weeks: Pick<WeekLine, "good" | "tough" | "top" | "hours">[];
  came_up: { pattern: Pattern; times: number; handled: number; place: Place | null }[];
  feelings: string[];
  lighter: Step[];
  open: number;
  /** Hours from writing something down to closing it, lately and in the two weeks before. */
  hours: number | null;
  hours_before: number | null;
  pillar: Pillar | null;
  day: number | null;
}

const MOST = 3;
const BIG = 9_999;
/** A feeling, one of the app's or a word of his own. */
export const isFelt = (v: unknown): v is string =>
  typeof v === "string" && !!v.trim() && [...v].length <= 60 && !soundsUnsafe(v);

/** Private, kept here by him, or once about danger: nothing about it leaves the device, not even that it was. */
export const staysHere = ({ is_private, review }: Pick<RecordOf<"mood_checks">, "is_private" | "review">): boolean =>
  is_private || !!review?.kept || !!review?.danger;

export function digest(input: {
  checks: RecordOf<"mood_checks">[];
  situations: RecordOf<"situations">[];
  sprint: Pick<RecordOf<"sprints">, "pillar" | "starts_on"> | null;
  date: LocalDate;
}): Digest {
  const { sprint, date } = input;
  const from = addDays(date, 1 - WINDOW);
  const here = new Set(input.checks.filter(staysHere).map((c) => c.id));
  const all = moments(input.checks).filter((c) => !here.has(c.id) && c.local_date <= date);
  const checks = all.filter((c) => c.local_date >= from);
  const lately = all.filter((c) => c.local_date >= addDays(date, -1));
  const situations = input.situations.filter((s) => !s.is_private && !isMeeting(s) && !here.has(s.mood_check_id ?? ""));
  const count = (side: "good" | "tough", day?: LocalDate) =>
    checks.filter((c) => c.side === side && (!day || c.local_date === day)).length;
  const felt = new Map<string, number>();
  for (const { emotion } of checks) {
    if (isFelt(emotion)) felt.set(emotion, (felt.get(emotion) ?? 0) + 1);
  }
  const stay = carried(situations, date);
  const whole = (n: number | null | undefined) => (n == null ? null : Math.min(BIG, Math.max(1, Math.round(n))));
  return {
    good: count("good"),
    tough: count("tough"),
    today: { good: count("good", date), tough: count("tough", date) },
    lately: {
      good: lately.filter((c) => c.side === "good").length,
      tough: lately.filter((c) => c.side === "tough").length,
      came_up: hardPatterns(lately).slice(0, MOST),
      other: lately.filter((c) => c.side === "tough" && !isPattern(c.review?.pattern)).length,
    },
    moves: moves(all, date),
    weeks: weeks(all, situations, date).map(({ good, tough, top, hours }) => ({ good, tough, top, hours: whole(hours) })),
    came_up: topPatterns(checks, date)
      .slice(0, MOST)
      .map(({ pattern, count: times, handled, place }) => ({ pattern, times, handled, place })),
    feelings: [...felt].sort((a, b) => b[1] - a[1]).slice(0, MOST).map(([label]) => label),
    lighter: whatHelps(checks).filter((s) => s.helped * 2 > s.tried).slice(0, 2).map((s) => s.step),
    open: situations.filter((s) => s.status === "open").length,
    hours: whole(stay?.hours),
    hours_before: whole(stay?.before),
    pillar: sprint?.pillar ?? null,
    day: sprint?.starts_on ? Math.min(BIG, Math.max(1, sprintDay(sprint.starts_on, date))) : null,
  };
}

/** The exact text the AI reads. */
export function digestLines(d: Digest): string[] {
  const times = (n: number) => (n === 1 ? "once" : `${n} times`);
  const hours = (n: number) => `${n} ${n === 1 ? "hour" : "hours"}`;
  const { lately } = d;
  return [
    [
      `Today and yesterday: ${lately.good} good, ${lately.tough} tough.`,
      ...lately.came_up.map((c) => `${PLAYBOOK[c.pattern].name} ${times(c.times)}.`),
      lately.other > 0 && `${lately.other} hard ${lately.other === 1 ? "moment fits" : "moments fit"} no pattern.`,
    ]
      .filter(Boolean)
      .join(" "),
    d.moves.length > 0 &&
      `The last 7 days next to the 7 before: ${d.moves.map((m) => `${PLAYBOOK[m.pattern].name} ${times(m.now)}, was ${m.before}.`).join(" ")}`,
    d.weeks.length > 1 &&
      `Week by week, the newest first: ${d.weeks
        .map(
          (w) =>
            `${w.good} good and ${w.tough} tough${w.top ? `, most often ${PLAYBOOK[w.top].name}` : ""}${w.hours === null ? "" : `, closed after ${hours(w.hours)}`}`,
        )
        .join("; ")}.`,
    `Last ${WINDOW} days: ${d.good} good, ${d.tough} tough.`,
    `Today: ${d.today.good} good, ${d.today.tough} tough.`,
    ...d.came_up.map(
      (c) =>
        `${PLAYBOOK[c.pattern].name}: ${times(c.times)}${whereText(c.times, c.place)}${c.handled ? `, handled well ${times(c.handled)}` : ""}.`,
    ),
    d.feelings.length > 0 && `Felt most: ${d.feelings.join(", ")}.`,
    d.lighter.length > 0 && `What makes it lighter: ${d.lighter.map((s) => STEPS[s].name.toLowerCase()).join(", ")}.`,
    `Still open: ${d.open}.`,
    d.hours !== null &&
      `Hard things stay open for about ${hours(d.hours)}.${d.hours_before === null ? "" : ` Before, it was ${hours(d.hours_before)}.`}`,
    d.pillar && `Working on: ${PILLARS[d.pillar].name}${d.day ? `, day ${d.day} of 30` : ""}.`,
  ].filter((line): line is string => !!line);
}

type Row = Record<string, unknown>;
const isRow = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);
const hasOnly = (row: Row, keys: string[]) =>
  Object.keys(row).length === keys.length && keys.every((k) => Object.hasOwn(row, k));
const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= BIG;
const isCountOrNull = (v: unknown) => v === null || isCount(v);
const isList = (v: unknown, max: number, ok: (item: unknown) => boolean) =>
  Array.isArray(v) && v.length <= max && v.every(ok);

/** For the server: a digest, or nothing. One unknown word or field and all of it is refused. */
export function readDigest(value: unknown): Digest | null {
  const ok =
    isRow(value) &&
    hasOnly(value, [
      "good",
      "tough",
      "today",
      "lately",
      "moves",
      "weeks",
      "came_up",
      "feelings",
      "lighter",
      "open",
      "hours",
      "hours_before",
      "pillar",
      "day",
    ]) &&
    [value.good, value.tough, value.open].every(isCount) &&
    isRow(value.today) &&
    hasOnly(value.today, ["good", "tough"]) &&
    [value.today.good, value.today.tough].every(isCount) &&
    isRow(value.lately) &&
    hasOnly(value.lately, ["good", "tough", "came_up", "other"]) &&
    [value.lately.good, value.lately.tough, value.lately.other].every(isCount) &&
    isList(value.lately.came_up, MOST, (c) => isRow(c) && hasOnly(c, ["pattern", "times"]) && isPattern(c.pattern) && isCount(c.times)) &&
    isList(
      value.moves,
      MOST_MOVES,
      (m) => isRow(m) && hasOnly(m, ["pattern", "now", "before"]) && isPattern(m.pattern) && isCount(m.now) && isCount(m.before),
    ) &&
    isList(
      value.weeks,
      MOST_WEEKS,
      (w) =>
        isRow(w) &&
        hasOnly(w, ["good", "tough", "top", "hours"]) &&
        isCount(w.good) &&
        isCount(w.tough) &&
        (w.top === null || isPattern(w.top)) &&
        isCountOrNull(w.hours),
    ) &&
    isList(
      value.came_up,
      MOST,
      (c) =>
        isRow(c) &&
        hasOnly(c, ["pattern", "times", "handled", "place"]) &&
        isPattern(c.pattern) &&
        isCount(c.times) &&
        isCount(c.handled) &&
        [null, "work", "home"].includes(c.place as string | null),
    ) &&
    isList(value.feelings, MOST, isFelt) &&
    isList(value.lighter, 2, isStep) &&
    [value.hours, value.hours_before, value.day].every(isCountOrNull) &&
    (value.pillar === null || PILLAR_KEYS.includes(value.pillar as Pillar));
  return ok ? (value as unknown as Digest) : null;
}
