/** The first talk: which questions are open, when it is over, and what is asked without an AI. */
import type { RecordOf } from "../records";
import type { Told } from "./asks";
import { eveningDate } from "../day";
import { soundsUnsafe } from "./safety";

type Talk = RecordOf<"talk">;

/** What he is told to expect. */
export const ABOUT = 10;
export const MOST_QUESTIONS = 12;

export interface TalkNow {
  /** The number of the last question. */
  asked: number;
  /** The page he has not finished. */
  open: Talk[];
  begun: boolean;
  over: boolean;
}
export function talkNow(rows: Talk[], settings: Pick<RecordOf<"app_settings">, "onboarded_at"> | undefined): TalkNow {
  const first = rows.filter((r) => r.kind === "first" && r.n).sort((a, b) => a.n! - b.n!);
  const asked = first.at(-1)?.n ?? 0;
  // Two devices that were apart can both have made this page. What he answered counts, else the one that was first.
  const done = new Set(first.filter((r) => r.answer || r.skipped).map((r) => r.n));
  const waiting = first
    .filter((r) => !done.has(r.n))
    .sort((a, b) => a.n! - b.n! || Date.parse(a.created_at) - Date.parse(b.created_at) || a.id.localeCompare(b.id));
  const open = waiting.filter((r, i) => r.n !== waiting[i - 1]?.n);
  return { asked, open, begun: first.length > 0, over: !!settings?.onboarded_at || (asked >= MOST_QUESTIONS && !open.length) };
}

/** The AI saw danger in what `went` along: it was in one of these answers, because it has read the others before. */
export const suspects = (rows: Talk[], went: string[]): Talk[] => rows.filter((r) => r.answer && !r.past && !r.seen && went.includes(r.id));

/** All he told, to know if two requests are about the same. */
export const toldSoFar = (rows: Talk[], about: string | null | undefined): string => JSON.stringify([about ?? "", ...rows.map((r) => r.answer)]);

type Check = RecordOf<"mood_checks">;
/** Where hard words belong that he wrote before the first question. */
export const OPEN_PAGE = "about";
/** Hard words from the talk that wait for "from the past" or "now". Only on their own day: later it does not ask. */
export function setAside(checks: Check[], rows: Talk[], now: Date, timeZone: string): Check[] {
  const day = eveningDate(now, timeZone);
  return checks.filter((c) => {
    const id = c.is_private ? c.review?.talk : undefined;
    if (!id || eveningDate(new Date(c.created_at), timeZone) !== day) return false;
    return id === OPEN_PAGE || rows.some((r) => r.id === id && !r.answer);
  });
}

/** A text as it can be saved: one answer or entry holds no more than `most` characters. */
export function pieces(text: string, most: number): string[] {
  const all = [...text];
  return Array.from({ length: Math.ceil(all.length / most) }, (_, i) => all.slice(i * most, (i + 1) * most).join(""));
}

const FIXED = [
  "What does a normal day look like now, from waking up to sleep?",
  "What takes most of your energy?",
  "Who matters most to you, and how is it between you?",
  "With whom is it hard, and what happens then?",
  "How is your body: sleep, food, movement, pain?",
  "What do you start again and again, and what makes you stop?",
  "When did something hard go well, and what was different then?",
  "What do you tell yourself when things go wrong?",
  "What do you want to be true in a year, at home and at work?",
  "How should someone talk to you when you are stuck?",
];
/** Without an AI, or when it does not answer: the next two that he has not been asked. */
export const fixedQuestions = (asked: (string | null)[]): string[] => FIXED.filter((q) => !asked.includes(q)).slice(0, 2);

/** Room for all he told in one request. */
const ROOM = 60_000;
/** The Sundays have their own, or after some weeks nothing he told first would be left. */
const SUNDAY_ROOM = 40_000;
const MOST_SUNDAY = 200;
export const MOST_TOLD = 300;

type Answered = Talk & { question: string; answer: string };
/** The newest that fit. */
function newest(answers: Answered[], room: number, most: number): Answered[] {
  let left = room;
  return answers.slice(answers.findLastIndex((r) => (left -= r.answer.length) < 0) + 1).slice(-most);
}
/** Every answer that may go along, in the order he gave them, and the rows they are from. The oldest go first if there is no room. */
export function told(rows: Talk[], room = ROOM): { list: Told[]; read: string[] } {
  const inOrder = (a: Talk, b: Talk) => Date.parse(a.created_at) - Date.parse(b.created_at) || (a.n ?? 0) - (b.n ?? 0);
  const answers = rows
    .filter((r): r is Answered => !!r.question && !!r.answer?.trim() && (!!r.past || !soundsUnsafe(r.answer)))
    .sort(inOrder);
  const kept = [
    ...newest(answers.filter((r) => r.kind !== "sunday"), room, MOST_TOLD - MOST_SUNDAY),
    ...newest(answers.filter((r) => r.kind === "sunday"), SUNDAY_ROOM, MOST_SUNDAY),
  ].sort(inOrder);
  return {
    list: kept.map((r) => ({ question: r.question, answer: r.answer, ...(r.past && { past: true as const }) })),
    read: kept.map((r) => r.id),
  };
}
