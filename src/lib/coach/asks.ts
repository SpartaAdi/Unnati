/**
 * The six things Gemini is asked, and what counts as an answer.
 * The device makes a request, the server reads it again with `readAsk`, and only what `readAnswer` lets
 * through is ever shown. One unknown field, label or placeholder and all of it is refused.
 */
import type { Pillar } from "../records";
import { type Digest, readDigest } from "./digest";
import { CHOICE_KEYS, type Choice, FEELINGS, type Feeling, isPattern, isStep, type Pattern, type Side, type Step } from "./playbook";
import { CONTACT, PLACEHOLDER } from "./placeholders";
import { isPractice, type Practice } from "./practices";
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
  /** "How did it go?" */
  went?: string;
}
/** What the app knows by itself: counts and labels, his plan, what missed lately, and today's practice. */
export interface Known {
  digest: Digest;
  plan: string[];
  missed: { pattern: Pattern | null; way: Choice }[];
  practice: { key: Practice; done: boolean | null } | null;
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
interface Asks {
  question: Setup;
  plan: Setup;
  tough: Entry;
  good: Entry;
  evening: Days;
  week: Days;
}
export const KINDS = ["question", "plan", "tough", "good", "evening", "week"] as const;
export type Kind = (typeof KINDS)[number];
export type AskOf<K extends Kind> = { [T in K]: { kind: T } & Asks[T] }[K];
export type Ask = AskOf<Kind>;

/** What Gemini says about a hard moment: what happened, the story around it, and one way out. */
export interface ToughReply {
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
  plans: { pattern: Pattern; how: string; belief: string; instead: string }[];
  practice: Practice;
  focus: string;
}
export interface EveningAnswer {
  focus: string;
  emotion: Feeling;
  how: string;
  practice: Practice;
  note: string;
}
export interface WeekAnswer {
  noticed: string;
  worked: string;
  change: { pattern: Pattern; how: string } | null;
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
  week: WeekAnswer;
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

/** His own words, or the app's: long enough for an entry whose names became placeholders. */
const isText = (most: number) => (v: unknown) =>
  typeof v === "string" && v.trim() !== "" && [...v].length <= most && !CONTACT.test(v) && !soundsUnsafe(v);
const WHEN = /^(?:today|yesterday|(?:[2-9]|[12]\d|30) days ago), (?:morning|afternoon|evening|night)$/;
const ENTRY = 4_000;

const isKnown = (v: unknown) =>
  has(v, {
    digest: (d) => readDigest(d) !== null,
    plan: (p) => isList(p, 0, 3, isText(600)),
    missed: (m) => isList(m, 0, 5, (one) => has(one, { pattern: orNull(isPattern), way: isWay })),
    practice: orNull((p) => has(p, { key: isPractice, done: orNull((d) => typeof d === "boolean") })),
  });
const isLine = (v: unknown) => {
  const fields = {
    when: (w: unknown) => typeof w === "string" && WHEN.test(w),
    side: (s: unknown) => s === "good" || s === "tough",
    feeling: orNull(isFeeling),
    text: isText(ENTRY),
  };
  return has(v, isRow(v) && Object.hasOwn(v, "went") ? { ...fields, went: isText(ENTRY) } : fields);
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
  const days = { lines: (l: unknown) => isList(l, 1, 400, isLine), known: isKnown };
  const fields = { question: setup, plan: setup, tough: entry, good: entry, evening: days, week: days }[kind];
  return has(value, { kind: isOne(kind), ...fields }) ? (value as unknown as Ask) : null;
}

/** Not for an answer from a machine: links, and anything near harm or medicine. */
const NEVER = /https?:|www\.|suicid|self.?harm|\b(kill|die|dying|death|hurt yourself|end your life|medication|medicine|diagnos)/i;

/** Plain text on one line, whatever came back. */
const clean = (text: string) =>
  text
    .replace(/[*_`#>]+/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** The answer in the app's own shape, or nothing. `sent` is what Gemini read, to know which names it may use. */
export function readAnswer<K extends Kind>(kind: K, value: unknown, sent: string): Answers[K] | null {
  if (!isRow(value)) return null;
  const known = new Set((sent.match(new RegExp(PLACEHOLDER.source, "giu")) ?? []).map((p) => p.toLowerCase().replace(/[[\]]/g, "")));
  let ok = true;
  const text = (from: unknown, most: number): string => {
    const line = typeof from === "string" ? clean(from) : "";
    const strangers = (line.match(new RegExp(PLACEHOLDER.source, "giu")) ?? []).some(
      (p) => !known.has(p.toLowerCase().replace(/[[\]]/g, "")),
    );
    // "[Person A]" is nobody we know, and he must never see one.
    const wrong = /[[\]]/.test(line.replace(new RegExp(PLACEHOLDER.source, "giu"), ""));
    if (!line || wrong || [...line].length > most || NEVER.test(line) || CONTACT.test(line) || soundsUnsafe(line) || strangers) ok = false;
    return line;
  };
  const one = <T>(from: unknown, is: (v: unknown) => v is T): T => {
    if (!is(from)) ok = false;
    return from as T;
  };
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
          },
    good: () =>
      value.danger === true
        ? { danger: true }
        : { worked: text(value.worked, 140), win: one(value.win, (v): v is boolean => typeof v === "boolean") },
    evening: () => ({
      focus: text(value.focus, 140),
      emotion: one(value.emotion, isFeeling),
      how: text(value.how, 140),
      practice: one(value.practice, isPractice),
      note: text(value.note, 240),
    }),
    week: () => ({
      noticed: text(value.noticed, 400),
      worked: text(value.worked, 160),
      change: isRow(value.change)
        ? { pattern: one(value.change.pattern, isPattern), how: text(value.change.how, 140) }
        : null,
    }),
  };
  const answer = read[kind]();
  return ok ? answer : null;
}
