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
  const open = first.filter((r) => r.answer === null);
  return { asked, open, begun: first.length > 0, over: !!settings?.onboarded_at || (asked >= MOST_QUESTIONS && !open.length) };
}

/** The questions of one page are made within a moment. */
const ONE_PAGE_MS = 10_000;
/** His answers on the last page. If the AI sees danger, it was in one of these: it has read the others before. */
export function unread(rows: Talk[]): Talk[] {
  const first = rows.filter((r) => r.kind === "first");
  const made = (r: Talk) => Date.parse(r.created_at);
  const last = Math.max(0, ...first.map(made));
  return first.filter((r) => r.answer && !r.past && last - made(r) < ONE_PAGE_MS);
}

type Check = RecordOf<"mood_checks">;
/** Hard words from the talk that wait for "from the past" or "now". Only on their own day: later it does not ask. */
export function setAside(checks: Check[], rows: Talk[], now: Date, timeZone: string): Check[] {
  const day = eveningDate(now, timeZone);
  return checks.filter((c) => {
    const n = c.is_private ? c.review?.talk : undefined;
    if (n === undefined || eveningDate(new Date(c.created_at), timeZone) !== day) return false;
    return n === 0 || rows.some((r) => r.kind === "first" && r.n === n && r.answer === null);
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
/** Every answer that may go along, in the order he gave them, and the rows they are from. The oldest go first if there is no room. */
export function told(rows: Talk[], room = ROOM): { list: Told[]; read: string[] } {
  const answers = rows
    .filter((r) => r.question && r.answer?.trim() && (r.past || !soundsUnsafe(r.answer)))
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || (a.n ?? 0) - (b.n ?? 0));
  let left = room;
  const from = answers.findLastIndex((r) => (left -= r.answer!.length) < 0) + 1;
  const kept = answers.slice(from);
  return {
    list: kept.map((r) => ({ question: r.question!, answer: r.answer!, ...(r.past && { past: true as const }) })),
    read: kept.map((r) => r.id),
  };
}
