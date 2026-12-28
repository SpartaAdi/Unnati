/** The Sunday review: when it is there, which page is open, and what is asked without an AI. */
import { addDays, eveningDate, type LocalDate, localDate, localMinutes, weekday } from "../day";
import type { Pillar, RecordOf } from "../records";
import { ABILITIES, type Ability, type AbilityNow } from "./abilities";
import { firstSentence, type Origin } from "./origin";
import { soundsUnsafe } from "./safety";
import { PILLAR_KEYS, PILLARS } from "./sprint";
import { moments, staysHere } from "./tally";

type Talk = RecordOf<"talk">;
type Check = RecordOf<"mood_checks">;
export interface Question {
  question: string;
  /** The place in one of his entries that it is about. */
  about: Origin | null;
}
export type SundayPage = 1 | 2 | 3 | 4;

/** Which numbers a page has. Two devices that are apart then make the same rows. Never more than eight. */
export const NUMBERS: Record<SundayPage, number[]> = { 1: [1, 2], 2: [3, 4, 5], 3: [6, 7], 4: [8] };
export const PAGES = 4;

const TEN = 10 * 60;
const TUESDAY = 2;
const SUNDAY = 0;
/** From Sunday 10 am to Tuesday night, with the hours before 4 am. */
export function reviewOn(now: Date, timeZone: string): LocalDate | null {
  const day = eveningDate(now, timeZone);
  const back = weekday(day);
  if (back > TUESDAY) return null;
  const early = back === SUNDAY && localDate(now, timeZone) === day && localMinutes(now, timeZone) < TEN;
  return early ? null : addDays(day, -back);
}

const FIRST_DAYS = 3;
/** With one or two days there is no week to look back on. */
export const hasBegun = (days: LocalDate[], sunday: LocalDate): boolean => days.some((d) => d <= addDays(sunday, -FIRST_DAYS));

const rowsOf = (rows: Talk[], sunday: LocalDate) => rows.filter((r) => r.kind === "sunday" && r.local_date === sunday && r.n);
export interface SundayNow {
  /** 5: every page is behind him, only the end is left. */
  page: SundayPage | 5;
  /** The questions of this page that wait. Empty: it has none yet. */
  open: Talk[];
  begun: boolean;
}
export function sundayNow(rows: Talk[], sunday: LocalDate): SundayNow {
  const mine = rowsOf(rows, sunday).sort((a, b) => a.n! - b.n! || Date.parse(a.created_at) - Date.parse(b.created_at) || a.id.localeCompare(b.id));
  const last = ([4, 3, 2, 1] as const).find((page) => mine.some((r) => NUMBERS[page].includes(r.n!)));
  if (!last) return { page: 1, open: [], begun: false };
  const done = new Set(mine.filter((r) => r.answer || r.skipped).map((r) => r.n));
  const waiting = mine.filter((r) => NUMBERS[last].includes(r.n!) && !done.has(r.n));
  const open = waiting.filter((r, i) => r.n !== waiting[i - 1]?.n);
  return { page: open.length ? last : ((last + 1) as SundayNow["page"]), open, begun: true };
}

export const OPEN = "How was your week? What worked, and what didn't?";
/** Everything else in the app is his own view. */
export const SOMEONE = "Ask someone who knows you if they have noticed anything different in you. What did they say?";
export const CHANGE = "What is the one thing you want to do differently next week?";
const NO_ENTRIES = "Which moment of this week stayed with you, and what was it about?";
const HARD = "How do you see this now, and what would you do the next time?";
const GOOD = "What made this go well?";

const MONTH = 28;
/** From the fourth week on, once a month: the question for someone else, and "Then and now". */
export function isMonthly(rows: Talk[], days: LocalDate[], sunday: LocalDate): boolean {
  const before = addDays(sunday, -MONTH);
  const last = rows.filter((r) => r.question === SOMEONE && r.local_date < sunday).map((r) => r.local_date).sort().at(-1);
  return days.some((d) => d <= before) && (!last || last <= before);
}

/** Against the same abilities a week before. One he has just added went nowhere. */
export const levelsUp = (now: AbilityNow[], before: AbilityNow[]): AbilityNow[] =>
  now.filter((a) => before.some((b) => b.ability === a.ability && b.level < a.level));

const WEEK_MS = 7 * 86_400_000;
/** Another one each week. */
export const areaOf = (sunday: LocalDate): Pillar => PILLAR_KEYS[Math.floor(Date.parse(sunday) / WEEK_MS) % PILLAR_KEYS.length];

/** What stands above a question. */
const LONGEST = 200;
export interface WeekInput {
  /** His entries from Monday to Sunday. */
  week: Check[];
  focus: Ability[];
  sunday: LocalDate;
  monthly: boolean;
}
/** The app's own, when no AI answers. Page 1 and 4 are always these. */
export function ownQuestions(page: SundayPage, { week, focus, sunday, monthly }: WeekInput): Question[] {
  if (page === 1) return [OPEN, ...(monthly ? [SOMEONE] : [])].map((question) => ({ question, about: null }));
  if (page === 4) return [{ question: CHANGE, about: null }];
  if (page === 3) {
    const ability = focus.length ? focus[Math.floor(Date.parse(sunday) / WEEK_MS) % focus.length] : null;
    return [
      ...(ability ? [`${ABILITIES[ability].name}: when did you manage it this week, and when was it hard?`] : []),
      `${PILLARS[areaOf(sunday)].name}: what is better than a month ago, and what do you put up with?`,
    ].map((question) => ({ question, about: null }));
  }
  const told = moments(week)
    .filter((c) => c.note && !staysHere(c) && !soundsUnsafe(c.note))
    .flatMap((c) => {
      const about = firstSentence({ table: "mood_checks", id: c.id, text: c.note! }, LONGEST);
      return about ? [{ ...c, about }] : [];
    });
  const strongest = (side: Check["side"]) =>
    told.filter((c) => c.side === side).sort((a, b) => (b.review?.strength ?? 1) - (a.review?.strength ?? 1) || b.local_date.localeCompare(a.local_date))[0];
  const [hard, good] = [strongest("tough"), strongest("good")];
  const questions = [...(hard ? [{ question: HARD, about: hard.about }] : []), ...(good ? [{ question: GOOD, about: good.about }] : [])];
  return questions.length ? questions : [{ question: NO_ENTRIES, about: null }];
}
