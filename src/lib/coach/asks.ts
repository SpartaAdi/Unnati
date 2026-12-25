/**
 * The six things Gemini is asked, and what counts as an answer.
 * The device makes a request, the server reads it again with `readAsk`, and only what `readAnswer` lets
 * through is ever shown. One unknown field, label or placeholder and all of it is refused.
 */
import type { Pillar } from "../records";
import { ACTIVITY_KEYS, isActivity, type Lift, type Todo } from "./activities";
import { type Digest, readDigest } from "./digest";
import { CHOICE_KEYS, type Choice, FEELINGS, type Feeling, isPattern, isStep, type Pattern, type Side, type Step } from "./playbook";
import { CONTACT, PLACEHOLDER } from "./placeholders";
import { isPractice, type Practice } from "./practices";
import { sameThought } from "./drives";
import { soundsUnsafe } from "./safety";
import { PILLAR_KEYS, type Scores } from "./sprint";

export interface Told {
  question: string;
  answer: string;
}
export interface Line {
  /** "today, morning", "3 days ago, night". Never a date. */
  when: string;
  side: Side;
  feeling: string | null;
  text: string;
  /** "What do I think will go wrong?" */
  feared?: string;
  /** "How did it go?" */
  went?: string;
}
export interface Thought {
  pattern: Pattern;
  thought: string;
}
/** What the app knows by itself: counts and labels, his plan, what missed lately, and today's practice. */
export interface Known {
  digest: Digest;
  plan: string[];
  missed: { pattern: Pattern | null; way: Choice }[];
  practice: { key: Practice; done: boolean | null } | null;
  /** What he did to feel better, and how often it got lighter. Missing from an app older than 25 December 2026. */
  lifted?: Lift[];
  /** The thoughts he confirmed with "That's me". */
  mine: Thought[];
  /** What Gemini noticed in his last week. */
  noticed: string | null;
}
interface Setup {
  scores: Scores;
  told: Told[];
}
interface Entry {
  text: string;
  feeling: string | null;
  pattern: Pattern | null;
  known: Known;
}
interface Days {
  lines: Line[];
  known: Known;
}
interface Week {
  lines: (Line & { about: Pattern | null })[];
  known: Known;
  /** The patterns to find the reasons for. */
  explain: Pattern[];
  /** The weekly question, and what he answered. */
  told: Told[];
  /** "Not me". Never to be said again. */
  refused: Thought[];
}
interface Asks {
  question: Setup;
  plan: Setup;
  tough: Entry;
  good: Entry;
  evening: Days;
  week: Week;
}
export const KINDS = ["question", "plan", "tough", "good", "evening", "week"] as const;
export type Kind = (typeof KINDS)[number];
export type AskOf<K extends Kind> = { [T in K]: { kind: T } & Asks[T] }[K];
export type Ask = AskOf<Kind>;

/** What Gemini says about a hard moment: what happened, the story around it, one way out, and something that does him good. */
export interface ToughReply extends Partial<Todo> {
  feeling: Feeling;
  under: string;
  fact: string;
  story: string;
  now: Step;
  way: Choice;
  /** What he could say, or do. */
  words: string;
  pattern: Pattern | null;
  /** "Not quite right." Added here, never by Gemini. */
  missed?: true;
}
export interface GoodReply {
  worked: string;
  /** An old trigger, met calmly. */
  win: boolean;
}
export type Reply = ToughReply | GoodReply;
export interface PlanAnswer {
  pillar: Pillar;
  result: string;
  /** `belief` is the thought that drives the pattern, and `instead` a truer one. */
  plans: ({ pattern: Pattern; how: string; belief: string; instead: string } & Partial<Todo>)[];
  practice: Practice;
  focus: string;
}
export interface EveningAnswer extends Partial<Todo> {
  /** The good feeling to aim for. */
  feel: Feeling;
  remember: string;
  focus: string;
  emotion: Feeling;
  how: string;
  practice: Practice;
  note: string;
}
/** Why a pattern drives him. `origin` points to his own words, and they are checked on the device. */
export interface FoundDrive {
  pattern: Pattern;
  trigger: string | null;
  thought: string;
  does: string | null;
  truer: string;
  origin: { from: "line" | "answer"; n: number; words: string } | null;
}
export interface WeekAnswer {
  noticed: string;
  worked: string;
  change: { pattern: Pattern; how: string } | null;
  drives: FoundDrive[];
  /** The next weekly question. Null: the app has its own. */
  question: string | null;
}
export interface Danger {
  danger: true;
}
export interface Answers {
  question: { question: string } | Danger;
  plan: PlanAnswer | Danger;
  tough: ToughReply | Danger;
  good: GoodReply | Danger;
  evening: EveningAnswer;
  week: WeekAnswer | Danger;
}
/** The ids of the entries an answer was made from. Once one of them is gone, so is the answer. */
export interface Read {
  read: string[];
}

type Row = Record<string, unknown>;
const isRow = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);
const LABELS: readonly unknown[] = [...FEELINGS.good, ...FEELINGS.tough];
const isFeeling = (v: unknown): v is Feeling => LABELS.includes(v);
const isWay = (v: unknown): v is Choice => CHOICE_KEYS.includes(v as Choice);
const orNull = (ok: (v: unknown) => boolean) => (v: unknown) => v === null || ok(v);
const isList = (v: unknown, least: number, most: number, ok: (item: unknown) => boolean): v is unknown[] =>
  Array.isArray(v) && v.length >= least && v.length <= most && v.every(ok);
/** Exactly these fields, each one right. */
const has = (v: unknown, fields: Record<string, (item: unknown) => boolean>): v is Row =>
  isRow(v) &&
  Object.keys(v).length === Object.keys(fields).length &&
  Object.entries(fields).every(([key, ok]) => Object.hasOwn(v, key) && ok(v[key]));

/** His own words, or the app's. */
const isText = (most: number) => (v: unknown) =>
  typeof v === "string" && v.trim() !== "" && [...v].length <= most && !CONTACT.test(v) && !soundsUnsafe(v);
const WHEN = /^(?:today|yesterday|(?:[2-9]|[12]\d|30) days ago), (?:morning|afternoon|evening|night)$/;
/** A whole entry, also when its names and numbers became longer placeholders. */
const ENTRY = 40_000;

const isTimes = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 9_999;
const isThought = (v: unknown) => has(v, { pattern: isPattern, thought: isText(600) });
const isKnown = (v: unknown) =>
  // A phone can keep the older app for days. Refused, its entries would get no reply and no look at danger.
  has(isRow(v) && !Object.hasOwn(v, "lifted") ? { ...v, lifted: [] } : v, {
    digest: (d) => readDigest(d) !== null,
    plan: (p) => isList(p, 0, 3, isText(600)),
    missed: (m) => isList(m, 0, 5, (one) => has(one, { pattern: orNull(isPattern), way: isWay })),
    practice: orNull((p) => has(p, { key: isPractice, done: orNull((d) => typeof d === "boolean") })),
    lifted: (l) => isList(l, 0, ACTIVITY_KEYS.length, (one) => has(one, { activity: isActivity, helped: isTimes, tried: isTimes })),
    mine: (m) => isList(m, 0, 3, isThought),
    noticed: orNull(isText(600)),
  });
const isLine = (more: Record<string, (item: unknown) => boolean> = {}) => (v: unknown) => {
  const fields = {
    ...more,
    when: (w: unknown) => typeof w === "string" && WHEN.test(w),
    side: (s: unknown) => s === "good" || s === "tough",
    feeling: orNull(isFeeling),
    text: isText(ENTRY),
  };
  const also = ["feared", "went"].filter((key) => isRow(v) && Object.hasOwn(v, key));
  return has(v, { ...fields, ...Object.fromEntries(also.map((key) => [key, isText(ENTRY)])) });
};
const isScores = (v: unknown) =>
  has(v, Object.fromEntries(PILLAR_KEYS.map((p) => [p, (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 10])));
const isTold = (v: unknown) => has(v, { question: isText(200), answer: isText(ENTRY) });
const isOne = (kind: Kind) => (v: unknown) => v === kind;

/** For the server: a request, or nothing. */
export function readAsk(value: unknown): Ask | null {
  const kind = isRow(value) ? KINDS.find((k) => k === value.kind) : undefined;
  if (!kind) return null;
  const setup = { scores: isScores, told: (t: unknown) => isList(t, 1, 3, isTold) };
  const entry = { text: isText(ENTRY), feeling: orNull(isFeeling), pattern: orNull(isPattern), known: isKnown };
  const days = { lines: (l: unknown) => isList(l, 1, 400, isLine()), known: isKnown };
  const week = {
    lines: (l: unknown) => isList(l, 1, 400, isLine({ about: orNull(isPattern) })),
    known: isKnown,
    explain: (e: unknown) => isList(e, 0, 3, isPattern),
    told: (t: unknown) => isList(t, 0, 5, isTold),
    refused: (r: unknown) => isList(r, 0, 10, isThought),
  };
  const fields = { question: setup, plan: setup, tough: entry, good: entry, evening: days, week }[kind];
  return has(value, { kind: isOne(kind), ...fields }) ? (value as unknown as Ask) : null;
}

/** Not for an answer from a machine: links, and anything near harm or medicine. */
const NEVER = /https?:|www\.|suicid|self.?harm|\b(kill|die|dying|death|hurt yourself|end your life|medication|medicine|diagnos)/i;

/** Never a guess about where he comes from. These words count only when he used them himself. */
const PAST =
  /(?<![\p{L}\p{M}])(?:childhood|childlike|(?:as|like|were|inner) an? (?:\p{L}+ )?(?:child|kid)|inner child|parents?|father|mother|dad(?:dy)?|mom|mum(?:my)?|papa|pitaji|bachpan|trauma\p{L}*|upbringing|gr[eo]w(?:ing)? up|when you were (?:young|little|small)|बचपन|पिता(?:जी)?|माता|माँ|मां|पापा|मम्मी)(?![\p{L}\p{M}])/giu;
/** His own child is someone else, if he wrote about one. */
const CHILD = /(?<![\p{L}\p{M}])(?:child(?:ren)?|kids?)(?![\p{L}\p{M}])/iu;
const HAS_CHILD = /(?<![\p{L}\p{M}])(?:child(?:ren)?|kids?|sons?|daughters?|baby|toddler|beta|beti|bacch?[ae]|बेटा|बेटे|बेटी|बच्च\p{M}*)(?![\p{L}\p{M}])/iu;
const guessesPast = (line: string, sent: string): boolean => {
  const his = sent.toLowerCase();
  const past = line.match(PAST) ?? [];
  if (past.some((words) => !his.includes(words.toLowerCase()))) return true;
  return !past.length && CHILD.test(line) && !HAS_CHILD.test(sent);
};

/** Plain text on one line, whatever came back. */
const clean = (text: string) =>
  text
    .replace(/[*_`#>]+/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** The answer in the app's own shape, or nothing. `sent` is what Gemini read, to know which names it may use. */
export function readAnswer<A extends Ask>(ask: A, value: unknown, sent: string): Answers[A["kind"]] | null {
  const { kind } = ask;
  if (!isRow(value)) return null;
  const known = new Set((sent.match(new RegExp(PLACEHOLDER.source, "giu")) ?? []).map((p) => p.toLowerCase().replace(/[[\]]/g, "")));
  let ok = true;
  const lineOf = (from: unknown, most: number): string | null => {
    const line = typeof from === "string" ? clean(from) : "";
    const strangers = (line.match(new RegExp(PLACEHOLDER.source, "giu")) ?? []).some(
      (p) => !known.has(p.toLowerCase().replace(/[[\]]/g, "")),
    );
    // "[Person A]" is nobody we know, and he must never see one.
    const wrong = /[[\]]/.test(line.replace(new RegExp(PLACEHOLDER.source, "giu"), ""));
    const no = !line || wrong || [...line].length > most || NEVER.test(line) || CONTACT.test(line) || soundsUnsafe(line) || strangers || guessesPast(line, sent);
    return no ? null : line;
  };
  const text = (from: unknown, most: number): string => {
    const line = lineOf(from, most);
    if (line === null) ok = false;
    return line ?? "";
  };
  const one = <T>(from: unknown, is: (v: unknown) => v is T): T => {
    if (!is(from)) ok = false;
    return from as T;
  };
  /** Which one must be right. For a sentence that can't be used, the app has its own. */
  const todo = (from: Row): Todo => ({ activity: one(from.activity, isActivity), todo: lineOf(from.todo, 180) });
  const about = (from: unknown) => (from === null || from === "none" ? null : one(from, isPattern));
  const isPillar = (v: unknown): v is Pillar => PILLAR_KEYS.includes(v as Pillar);

  const read: { [T in Kind]: () => Answers[T] } = {
    question: () => (value.danger === true ? { danger: true } : { question: text(value.question, 140) }),
    plan: () => {
      if (value.danger === true) return { danger: true };
      const plans = isList(value.plans, 1, 3, isRow) ? (value.plans as Row[]) : [];
      if (!plans.length || new Set(plans.map((p) => p.pattern)).size !== plans.length) ok = false;
      return {
        pillar: one(value.pillar, isPillar),
        result: text(value.result, 200),
        plans: plans.map((p) => ({
          pattern: one(p.pattern, isPattern),
          how: text(p.how, 140),
          belief: text(p.belief, 140),
          instead: text(p.instead, 140),
          ...todo(p),
        })),
        practice: one(value.practice, isPractice),
        focus: text(value.focus, 140),
      };
    },
    tough: () =>
      value.danger === true
        ? { danger: true }
        : {
            feeling: one(value.feeling, isFeeling),
            under: text(value.under, 80),
            fact: text(value.fact, 200),
            story: text(value.story, 200),
            now: one(value.now, isStep),
            way: one(value.way, isWay),
            words: text(value.words, 240),
            pattern: about(value.pattern),
            ...todo(value),
          },
    good: () =>
      value.danger === true
        ? { danger: true }
        : { worked: text(value.worked, 140), win: one(value.win, (v): v is boolean => typeof v === "boolean") },
    evening: () => ({
      feel: one(value.feel, (v): v is Feeling => FEELINGS.good.includes(v as never)),
      remember: text(value.remember, 160),
      focus: text(value.focus, 140),
      emotion: one(value.emotion, isFeeling),
      how: text(value.how, 140),
      practice: one(value.practice, isPractice),
      note: text(value.note, 240),
      ...todo(value),
    }),
    week: () => {
      if (value.danger === true) return { danger: true };
      return {
        noticed: text(value.noticed, 400),
        worked: text(value.worked, 160),
        change: isRow(value.change) ? { pattern: one(value.change.pattern, isPattern), how: text(value.change.how, 140) } : null,
        drives: reasons(value.drives),
        question: lineOf(value.question, 140),
      };
    },
  };
  /** Unlike everywhere else, one that is wrong is left out and the others stay. */
  const reasons = (from: unknown): FoundDrive[] => {
    if (ask.kind !== "week" || !Array.isArray(from)) return [];
    const { explain, refused, lines, told } = ask as AskOf<"week">;
    const good: FoundDrive[] = [];
    for (const d of from.filter(isRow)) {
      const maybe = (line: unknown, most: number) => (typeof line === "string" && !line.trim() ? "" : lineOf(line, most));
      const { pattern } = d;
      const [trigger, thought, does, truer] = [maybe(d.trigger, 60), lineOf(d.thought, 140), maybe(d.does, 140), lineOf(d.truer, 140)];
      if (!isPattern(pattern) || !explain.includes(pattern) || good.some((g) => g.pattern === pattern)) continue;
      if (trigger === null || thought === null || does === null || truer === null) continue;
      if (refused.some((r) => sameThought(r.thought, thought))) continue;
      const { from: place, n, words } = isRow(d.origin) ? d.origin : {};
      const there = place === "line" ? lines.length : place === "answer" ? told.length : 0;
      // The words themselves are looked up on the device, once the names are back.
      const origin =
        Number.isInteger(n) && (n as number) >= 1 && (n as number) <= there && lineOf(words, 160) !== null
          ? { from: place as "line" | "answer", n: n as number, words: lineOf(words, 160)! }
          : null;
      good.push({ pattern, trigger: trigger || null, thought, does: does || null, truer, origin });
    }
    return good;
  };
  const answer = read[kind]();
  return ok ? (answer as Answers[A["kind"]]) : null;
}
