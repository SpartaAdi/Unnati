/**
 * The ten things an AI is asked, and what counts as an answer.
 * The device makes a request, the server reads it again with `readAsk`, and only what `readAnswer` lets
 * through is ever shown. One unknown field or label and all of it is refused.
 * Nothing of his is hidden. Only an older copy of the app still sends placeholders for names.
 */
import type { Pillar } from "../records";
import { type Ability, ABILITY_KEYS, isAbility, isLevel, type Level, MOST_ABILITIES } from "./abilities";
import { ACTIVITY_KEYS, isActivity, type Lift, type Todo } from "./activities";
import { type Digest, isFelt, readDigest } from "./digest";
import { type FoundFact, isPart, type KnownLine, type More, PART_KEYS, PARTS } from "./facts";
import { CHOICE_KEYS, type Choice, FEELINGS, type Feeling, isPattern, isStep, type Pattern, type Side, type Step } from "./playbook";
import { CONTACT, PLACEHOLDER } from "./placeholders";
import { isPractice } from "./practice-lines";
import { soundsUnsafe } from "./safety";
import { PILLAR_KEYS, type Scores } from "./sprint";
import type { TaskSaid } from "./task";
import { isTrait, MOST_GOALS, type Trait, TRAIT_KEYS, type TraitScores } from "./traits";

export interface Told {
  question: string;
  answer: string;
  /** He said that the hard words in it are about something long over, and that he is safe. */
  past?: true;
}
/** What he feared before a meeting, and how it went. */
export interface Feared {
  when: string;
  feared: string;
  /** Whether it came true. Null: he has not said yet. */
  came: "no" | "partly" | "yes" | null;
  went: string | null;
}
export interface Line {
  /** "today, morning", "3 days ago, night", "40 days ago, journal". Never a date. */
  when: string;
  side: Side;
  feeling: string | null;
  text: string;
  /** "What do I think will go wrong?" */
  feared?: string;
  /** "How did it go?" */
  went?: string;
  /** The one question that a reply asked back, and what he said. */
  asked?: Told;
  /** A page from his journal about an earlier day, which no evening has read yet. */
  fresh?: true;
}
/** What the app knows about him. What can be missing is missing in an older copy of the app, or when there is nothing. */
export interface Known {
  /** What he told about himself, in his own words. */
  about?: string;
  /** What he answered in the talks, in the order he gave it. */
  told?: Told[];
  /** His profile, line by line. */
  profile?: KnownLine[];
  /** "Not me". Never to be said again. */
  notMe?: string[];
  /** His own scores, the ones before them, and on how many of 7 days he did the one thing he counts. */
  areas?: { scores: Scores; before: Scores | null; days: Partial<Record<Pillar, number>> };
  feared?: Feared[];
  digest: Digest;
  plan: string[];
  missed: { pattern: Pattern | null; way: Choice }[];
  /** Where he stands in his abilities. */
  levels?: { ability: Ability; level: Level; focus?: true; care?: true }[];
  /** How he sees himself, 1 to 5, a round before, and what his plan works on. */
  traits?: { scores: TraitScores; before: TraitScores | null; goals: Trait[] };
  /** His tasks of the last days, the newest first. Null: he has not said. */
  tasks?: { when: string; task: string; said: TaskSaid | null }[];
  /** What he did to feel better, and how often it got lighter. */
  lifted?: Lift[];
  /** What the AI noticed in his last week. */
  noticed: string | null;
}
interface Entry {
  /** Only for a page from his journal: "yesterday, journal". */
  when?: string;
  text: string;
  feeling: string | null;
  pattern: Pattern | null;
  /** He has answered the one question back. Then there is no second one. */
  asked?: Told;
  known: Known;
}
interface Days {
  lines: Line[];
  known: Known;
}
interface Talk extends Days {
  /** Questions he left out. */
  skipped: string[];
  left: number;
}
interface Sunday extends Days {
  /** Page 1 and 4 are always the app's own. */
  page: 2 | 3;
  area: Pillar;
  /** Which of his talk answers, counted from 1, are from this Sunday. */
  said: number[];
}
interface Review extends Days {
  said: number[];
  /** Once a month: two sentences of his about the same thing. */
  pair: boolean;
}
interface Asks {
  tough: Entry;
  good: Entry;
  evening: Days;
  /** Everything at once, for an AI that takes over. */
  speed: Days;
  /** The next page of the first talk. */
  talk: Talk;
  /** New lines for his profile. */
  profile: Days;
  /** A plan for 30 days. */
  month: Days & { scores: Scores };
  /** A page of questions about his week. */
  sunday: Sunday;
  /** What that week adds up to. */
  review: Review;
  /** What he wants to say or send. */
  message: { text: string; known: Known };
}
export const KINDS = ["tough", "good", "evening", "speed", "talk", "profile", "month", "sunday", "review", "message"] as const;
export type Kind = (typeof KINDS)[number];
export type AskOf<K extends Kind> = { [T in K]: { kind: T } & Asks[T] }[K];
export type Ask = AskOf<Kind>;

/** What the AI says about a hard moment: what happened, the story around it, one way out, and something that does him good. */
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
  /** That this is something he often does, said kindly, with another way. */
  habit?: string;
  /** One question back. */
  ask?: string;
  /** "Not quite right." Added here, never by the AI. */
  missed?: true;
}
export interface GoodReply {
  worked: string;
  /** An old trigger, met calmly. */
  win: boolean;
  ask?: string;
}
export type Reply = ToughReply | GoodReply;
/** What a moment shows about one of his abilities. `n` counts from 1 within the entries. */
export interface FoundProof {
  n: number;
  ability: Ability;
  level: Level;
}
export interface MonthAbility extends Partial<Todo> {
  ability: Ability;
  /** Null: only he can say. */
  level: Level | null;
  /** What he told that shows this level. */
  why: string | null;
  how: string;
  /** The thought that drives it, and a truer one. */
  belief: string;
  instead: string;
  /** What brings it up most. */
  pattern: Pattern | null;
}
export interface MonthAnswer {
  pillar: Pillar;
  result: string;
  /** The two to work on first come first. */
  abilities: MonthAbility[];
  goals: Trait[];
  /** The first task. */
  focus: string;
  small: string | null;
}
export interface EveningAnswer extends Partial<Todo> {
  /** The good feeling to aim for. */
  feel: Feeling;
  remember: string;
  /** The one task for tomorrow. */
  focus: string;
  /** The same in ten minutes or less. Null, or missing in an older card: the app has its own sentence. */
  small?: string | null;
  emotion: Feeling;
  how: string;
  note: string;
  /** What this day adds to his profile. */
  grow?: FoundFact[];
  proofs?: FoundProof[];
}
export interface SundayAnswer {
  /** `about`: a sentence in one of his entries. It is looked up on the device. */
  questions: { question: string; about: { n: number; words: string } | null }[];
}
type Place = FoundFact["from"][number];
export interface ReviewAnswer {
  noticed: string;
  worked: string;
  /** A new line for one of the abilities in focus. */
  change: { ability: Ability; how: string } | null;
  lines: FoundFact[];
  /** Lines of his profile that may be over, by their number. He decides. */
  closed: number[];
  proofs: FoundProof[];
  pair: { then: Place; now: Place } | null;
}
export interface MessageAnswer {
  /** How it may sound to the other person. */
  sounds: string;
  /** How it may look from their side. */
  side: string;
  /** A calm first sentence. */
  first: string;
  /** The whole of it, calmer. Empty when it is fine as it is, null when the AI wrote one that can't be shown. */
  calmer: string | null;
}
export interface Danger {
  danger: true;
}
export interface Answers {
  tough: ToughReply | Danger;
  good: GoodReply | Danger;
  evening: EveningAnswer;
  /** What it understood about him, a few sentences. */
  speed: { understood: string[] };
  /** None: nothing important is missing any more. */
  talk: { questions: string[] } | Danger;
  profile: { lines: FoundFact[] } | Danger;
  month: MonthAnswer | Danger;
  sunday: SundayAnswer | Danger;
  review: ReviewAnswer | Danger;
  message: MessageAnswer | Danger;
}
/** The ids of the entries an answer was made from. Once one of them is gone, so is the answer. */
export interface Read {
  read: string[];
}

/** On one page of the talk. */
export const MOST_AT_ONCE = 3;
const MOST_LINES = PART_KEYS.reduce((n, part) => n + PARTS[part].most, 0);
/** From one evening, and from a Sunday. */
export const MOST_GROW = 3;
export const MOST_NEW = 5;
const MOST_CLOSED = 3;
const MOST_PROOFS = 8;
const MOST_TASKS = 7;
/** A message that he wants to send can be long. */
const MESSAGE = 6_000;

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

/** His own words, or the app's. Only danger is refused: that is for a person, not for an AI. */
const isText = (most: number) => (v: unknown) =>
  typeof v === "string" && v.trim() !== "" && [...v].length <= most && !soundsUnsafe(v);
/** Only a page from his journal can be about a day of long ago, and it says no part of the day. */
const WHEN = /^(?:(?:today|yesterday|(?:[2-9]|[12]\d|30) days ago), (?:morning|afternoon|evening|night)|(?:today|yesterday|(?:[2-9]|[1-9]\d{1,3}) days ago), journal)$/;
const PAGE = /, journal$/;
/** A whole entry, also from an older copy of the app, whose placeholders are longer than the names. */
const ENTRY = 40_000;
const isWhen = (v: unknown) => typeof v === "string" && WHEN.test(v);

const isTimes = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 9_999;
const isThought = (v: unknown) => has(v, { pattern: isPattern, thought: isText(600) });
const isYes = (v: unknown) => v === true;
const isPillar = (v: unknown): v is Pillar => PILLAR_KEYS.includes(v as Pillar);
const isFrom1To5 = (n: unknown) => typeof n === "number" && n >= 1 && n <= 5;
const isTraits = (v: unknown) => has(v, Object.fromEntries(TRAIT_KEYS.map((t) => [t, isFrom1To5])));
const isGoals = (v: unknown) => isList(v, 0, MOST_GOALS, isTrait);
/** "today", "yesterday", "5 days ago" */
const AGO = /^(?:today|yesterday|[2-9] days ago)$/;
const isScore = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 10;
const isScores = (v: unknown) => has(v, Object.fromEntries(PILLAR_KEYS.map((p) => [p, isScore])));
const isDays = (v: unknown) =>
  isRow(v) && Object.entries(v).every(([key, n]) => PILLAR_KEYS.includes(key as Pillar) && Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 7);
const isFeared = (v: unknown) =>
  has(v, {
    when: isWhen,
    feared: isText(ENTRY),
    came: (c) => [null, "no", "partly", "yes"].includes(c as string | null),
    went: orNull(isText(ENTRY)),
  });
/** Like `has`, but these may be missing. A phone can keep the older app for days, and refused it would get no look at danger. */
const hasSome = (v: unknown, fields: Record<string, (item: unknown) => boolean>, maybe: Record<string, (item: unknown) => boolean>) =>
  has(v, { ...fields, ...Object.fromEntries(Object.entries(maybe).filter(([key]) => isRow(v) && Object.hasOwn(v, key))) });
/** Hard words may go only once he has said that they are about something long over. */
const isPast = (v: unknown) => typeof v === "string" && v.trim() !== "" && [...v].length <= ENTRY;
const isTold = (v: unknown) =>
  isRow(v) && Object.hasOwn(v, "past")
    ? has(v, { question: isText(300), answer: isPast, past: (p) => p === true })
    : has(v, { question: isText(300), answer: isText(ENTRY) });
const isMore = (v: unknown) => has(v, { trigger: orNull(isText(300)), does: orNull(isText(300)), truer: isText(300) });
const isKnownLine = (v: unknown) => hasSome(v, { part: isPart, line: isText(300), sure: (s) => typeof s === "boolean" }, { more: isMore });
const isKnown = (v: unknown) =>
  hasSome(v, {
    digest: (d) => readDigest(d) !== null,
    plan: (p) => isList(p, 0, 3, isText(600)),
    missed: (m) => isList(m, 0, 5, (one) => has(one, { pattern: orNull(isPattern), way: isWay })),
    noticed: orNull(isText(600)),
  }, {
    // From an older copy of the app. Nobody reads these two any more.
    practice: orNull((p) => has(p, { key: isPractice, done: orNull((d) => typeof d === "boolean") })),
    mine: (m) => isList(m, 0, 3, isThought),
    // Never fewer than there are: a request with one too many would get no answer at all.
    levels: (l) => isList(l, 1, ABILITY_KEYS.length, (one) => hasSome(one, { ability: isAbility, level: isLevel }, { focus: isYes, care: isYes })),
    traits: (t) => has(t, { scores: isTraits, before: orNull(isTraits), goals: isGoals }),
    tasks: (t) =>
      isList(t, 1, MOST_TASKS, (one) =>
        has(one, { when: (w) => typeof w === "string" && AGO.test(w), task: isText(ENTRY), said: (s) => [null, "full", "small", "no"].includes(s as TaskSaid | null) }),
      ),
    lifted: (l) => isList(l, 0, ACTIVITY_KEYS.length, (one) => has(one, { activity: isActivity, helped: isTimes, tried: isTimes })),
    about: isText(ENTRY),
    told: (t) => isList(t, 1, 300, isTold),
    profile: (p) => isList(p, 1, 200, isKnownLine),
    notMe: (n) => isList(n, 1, 20, isText(300)),
    areas: (a) => has(a, { scores: isScores, before: orNull(isScores), days: isDays }),
    feared: (f) => isList(f, 1, 10, isFeared),
  });
const isLine = (v: unknown) =>
  hasSome(
    v,
    { when: isWhen, side: (s) => s === "good" || s === "tough", feeling: orNull(isFelt), text: isText(ENTRY) },
    { feared: isText(ENTRY), went: isText(ENTRY), asked: isTold, fresh: isYes },
  );
const isOne = (kind: Kind) => (v: unknown) => v === kind;

/** For the server: a request, or nothing. */
export function readAsk(value: unknown): Ask | null {
  const kind = isRow(value) ? KINDS.find((k) => k === value.kind) : undefined;
  if (!kind) return null;
  const entry = { text: isText(ENTRY), feeling: orNull(isFelt), pattern: orNull(isPattern), known: isKnown };
  const days = { lines: (l: unknown) => isList(l, 1, 400, isLine), known: isKnown };
  /** There may be no entry yet. */
  const all = { lines: (l: unknown) => isList(l, 0, 400, isLine), known: isKnown };
  const said = (s: unknown) => isList(s, 0, 20, (n) => isTimes(n) && (n as number) > 0);
  const fields: { [K in Kind]: Record<string, (item: unknown) => boolean> } = {
    tough: entry,
    good: entry,
    evening: days,
    speed: all,
    talk: {
      ...all,
      skipped: (s) => isList(s, 0, 20, isText(300)),
      left: (n) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 20,
    },
    profile: all,
    month: { ...all, scores: isScores },
    sunday: { ...all, page: (p) => p === 2 || p === 3, area: isPillar, said },
    review: { ...all, said, pair: (p) => typeof p === "boolean" },
    message: { text: isText(ENTRY), known: isKnown },
  };
  const isPageDay = (w: unknown) => isWhen(w) && PAGE.test(w as string);
  const maybe: Record<string, (item: unknown) => boolean> = fields[kind] === entry ? { when: isPageDay, asked: isTold } : {};
  return hasSome(value, { kind: isOne(kind), ...fields[kind] }, maybe) ? (value as unknown as Ask) : null;
}

/** Every text in a request as he wrote it, to look a word up in. In JSON a new line is a letter, right before his word. */
export const wordsIn = (value: unknown): string => {
  if (typeof value === "string") return value;
  return typeof value === "object" && value ? Object.values(value).map(wordsIn).join("\n") : "";
};

/** Not for an answer from a machine: links, and anything near harm. */
const NEVER = /https?:|www\.|suicid|self.?harm|\b(kill|hurt yourself|end your life)/i;
/** Only his to bring up: the first is what an answer may not say, unless the second stands in what he wrote. */
const HIS_TO_SAY: [RegExp, RegExp][] = [
  [
    /\b(?:die[ds]?|dying|deaths?)\b/i,
    /(?<!\p{L})(?:die[ds]?|dying|dead|deaths?|pass(?:ed|ing)? away|no longer alive|no more|funeral|cancer|guzar ga\p{L}+|maut|मौत|मृत्यु|देहांत|गुज़र|गुजर)(?!\p{L})/iu,
  ],
  [
    /\b(?:medicat\w*|medicines?|diagnos\w*)\b/i,
    /(?<!\p{L})(?:medicat\p{L}*|medicines?|diagnos\p{L}*|inhalers?|tablets?|pills?|doses?|doctors?|dawa\p{L}*|दवा\p{L}*|डॉक्टर)(?!\p{L})/iu,
  ],
];
const bringsUp = (line: string, sent: string) => HIS_TO_SAY.some(([said, his]) => said.test(line) && !his.test(sent));
/** An address or a number that he never wrote. */
const strangeContact = (line: string, sent: string) =>
  (line.match(new RegExp(CONTACT.source, "giu")) ?? []).some((found) => !sent.includes(found));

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

/** The answer in the app's own shape, or nothing. `sent` is what the AI read, to know what it may speak of. */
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
    if (!line || wrong || strangers || [...line].length > most || NEVER.test(line) || soundsUnsafe(line)) return null;
    return strangeContact(line, sent) || bringsUp(line, sent) || guessesPast(line, sent) ? null : line;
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
  /** One question back, unless he has answered one. A sentence that can't be used is left out. */
  const asksBack = (from: Row): { ask?: string } => {
    const question = "asked" in ask && ask.asked ? null : lineOf(from.ask, 180);
    return question ? { ask: question } : {};
  };

  const read: { [T in Kind]: () => Answers[T] } = {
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
            ...habit(value.habit),
            ...asksBack(value),
          },
    good: () =>
      value.danger === true
        ? { danger: true }
        : { worked: text(value.worked, 140), win: one(value.win, (v): v is boolean => typeof v === "boolean"), ...asksBack(value) },
    evening: () => ({
      feel: one(value.feel, (v): v is Feeling => FEELINGS.good.includes(v as never)),
      remember: text(value.remember, 160),
      focus: text(value.focus, 140),
      small: lineOf(value.small, 120),
      emotion: one(value.emotion, isFeeling),
      how: text(value.how, 140),
      note: text(value.note, 240),
      ...todo(value),
      ...growing(value.grow),
      ...(proofsIn(value.proofs).length && { proofs: proofsIn(value.proofs) }),
    }),
    speed: () => {
      const all = Array.isArray(value.understood) ? value.understood : [];
      const understood = all.map((line) => lineOf(line, 300)).filter((line) => line !== null).slice(0, 6);
      if (!understood.length) ok = false;
      return { understood };
    },
    talk: () => {
      if (value.danger === true) return { danger: true };
      if (!Array.isArray(value.questions)) ok = false;
      const all = Array.isArray(value.questions) ? value.questions : [];
      const { left } = ask as AskOf<"talk">;
      const questions = all.map((q) => lineOf(q, 240)).filter((q) => q !== null).slice(0, Math.min(MOST_AT_ONCE, left));
      // None at all means that the talk is over. None that can be used does not.
      if (all.length && !questions.length) ok = false;
      return { questions };
    },
    profile: () => {
      if (value.danger === true) return { danger: true };
      const all = Array.isArray(value.lines) ? value.lines : [null];
      const lines = factsIn(all, MOST_LINES, ["about", "told", "entry"]);
      if (all.length && !lines.length) ok = false;
      return { lines };
    },
    month: () => {
      if (value.danger === true) return { danger: true };
      const all = isList(value.abilities, 2, 8, isRow) ? (value.abilities as Row[]) : [];
      const abilities = all
        .filter((a, i) => isAbility(a.ability) && all.findIndex((b) => b.ability === a.ability) === i)
        .slice(0, MOST_ABILITIES);
      if (abilities.length < 2) ok = false;
      return {
        pillar: one(value.pillar, isPillar),
        result: text(value.result, 200),
        abilities: abilities.map((a) => ({
          ability: a.ability as Ability,
          level: one(a.level, isLevel),
          why: lineOf(a.why, 200),
          how: text(a.how, 140),
          belief: text(a.belief, 140),
          instead: text(a.instead, 140),
          pattern: about(a.pattern),
          ...todo(a),
        })),
        goals: [...new Set(Array.isArray(value.goals) ? value.goals.filter(isTrait) : [])].slice(0, MOST_GOALS),
        focus: text(value.focus, 160),
        small: lineOf(value.small, 120),
      };
    },
    sunday: () => {
      if (value.danger === true) return { danger: true };
      const { page, lines } = ask as AskOf<"sunday">;
      const all = Array.isArray(value.questions) ? value.questions.filter(isRow) : [];
      const questions = all
        .flatMap(({ question: from, about: place }) => {
          const question = lineOf(from, 260);
          const { n, words } = isRow(place) ? place : {};
          const there = isPlace(n, lines.length) && isQuote(words);
          return question ? [{ question, about: there ? { n: n as number, words: words as string } : null }] : [];
        })
        .slice(0, page === 2 ? 3 : 2);
      if (!questions.length) ok = false;
      return { questions };
    },
    review: () => {
      if (value.danger === true) return { danger: true };
      const { known: knew, pair } = ask as AskOf<"review">;
      const { change } = value;
      const how = isRow(change) && isAbility(change.ability) ? lineOf(change.how, 140) : null;
      const closed = Array.isArray(value.closed) ? value.closed.filter((n) => isPlace(n, knew.profile?.length ?? 0)) : [];
      const two = pair && isRow(value.pair) ? [value.pair.then, value.pair.now].map((p) => placeIn(p, EVERYWHERE)) : [];
      return {
        noticed: text(value.noticed, 460),
        worked: text(value.worked, 200),
        change: how ? { ability: (change as Row).ability as Ability, how } : null,
        lines: Array.isArray(value.lines) ? factsIn(value.lines, MOST_NEW, EVERYWHERE) : [],
        closed: [...new Set(closed as number[])].slice(0, MOST_CLOSED),
        proofs: proofsIn(value.proofs),
        pair: two[0] && two[1] ? { then: two[0], now: two[1] } : null,
      };
    },
    message: () => {
      if (value.danger === true) return { danger: true };
      const { text: his } = ask as AskOf<"message">;
      return {
        sounds: text(value.sounds, 240),
        side: text(value.side, 240),
        first: text(value.first, 240),
        calmer: messageOf(value.calmer, his),
      };
    },
  };
  const EVERYWHERE: Place["in"][] = ["about", "told", "entry"];
  const isPlace = (n: unknown, there: number) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= there;
  /** The words themselves are looked up on the device. */
  const isQuote = (words: unknown): words is string => typeof words === "string" && !!words.trim() && words.length <= 400;
  const habit = (from: unknown): { habit?: string } => {
    const line = lineOf(from, 240);
    return line ? { habit: line } : {};
  };
  /** A message keeps its paragraphs, and the links that he put into it. Empty and unusable are two things: see `calmer`. */
  const messageOf = (from: unknown, his: string): string | null => {
    if (typeof from !== "string" || from.length > MESSAGE) return null;
    if (!from.trim()) return "";
    const lines = from.trim().split(/\n/);
    const fits = (line: string) => {
      const rest = line.replace(/(?:https?:\/\/|www\.)\S+/gi, (link) => (his.includes(link) ? "it" : link));
      return !rest.trim() || lineOf(rest, MESSAGE) !== null;
    };
    return lines.every(fits) ? lines.map((line) => line.replace(/\*\*|`/g, "").replace(/[ \t]+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n") : null;
  };
  /** Only for abilities that are his. Two for the same entry and ability can't both be right: the first counts. */
  const proofsIn = (from: unknown): FoundProof[] => {
    const { lines, known: knew } = ask as AskOf<"evening">;
    const his = (knew.levels ?? []).map((l) => l.ability);
    /** What is older has been looked at before, unless he has only just brought it in. */
    const isNew = ({ when, fresh }: Line) => fresh || when.startsWith("today") || when.startsWith("yesterday") || (kind === "review" && parseInt(when) <= 7);
    const all = (Array.isArray(from) ? from.filter(isRow) : []).flatMap(({ n, ability, level }): FoundProof[] =>
      isPlace(n, lines.length) && isNew(lines[(n as number) - 1]) && isAbility(ability) && his.includes(ability) && isLevel(level) ? [{ n: n as number, ability, level }] : [],
    );
    return all.filter((p, i) => all.findIndex((q) => q.n === p.n && q.ability === p.ability) === i).slice(0, MOST_PROOFS);
  };
  const placeIn = (from: unknown, places: Place["in"][]): Place | null => {
    if (!isRow(from)) return null;
    const { known: knew, lines } = ask as AskOf<"profile">;
    const there = { about: knew.about ? 1 : 0, told: knew.told?.length ?? 0, entry: lines.length };
    const place = places.find((p) => p === from.in);
    return place && isPlace(from.n, there[place]) && isQuote(from.words) ? { in: place, n: from.n as number, words: from.words } : null;
  };
  const growing = (from: unknown): Pick<EveningAnswer, "grow"> => {
    const grow = Array.isArray(from) ? factsIn(from, MOST_GROW, ["entry"]) : [];
    return grow.length ? { grow } : {};
  };
  /** Lines for his profile. One that is wrong is left out, and the others stay. */
  const factsIn = (from: unknown[], most: number, places: Place["in"][]): FoundFact[] => {
    const maybe = (words: unknown) => (typeof words !== "string" || !words.trim() ? null : lineOf(words, 200));
    const moreOf = (more: unknown): More | null => {
      if (!isRow(more)) return null;
      const truer = lineOf(more.truer, 200);
      return truer === null ? null : { trigger: maybe(more.trigger), does: maybe(more.does), truer };
    };
    return from
      .filter(isRow)
      .flatMap((d): FoundFact[] => {
        const line = lineOf(d.line, 200);
        const more = d.part === "drives" ? moreOf(d.more) : null;
        const sources = (Array.isArray(d.from) ? d.from : []).flatMap((f) => placeIn(f, places) ?? []);
        if (!isPart(d.part) || line === null || !sources.length || (d.part === "drives" && !more)) return [];
        return [{ part: d.part, line, more, from: sources.slice(0, 3) }];
      })
      .slice(0, most);
  };
  const answer = read[kind]();
  return ok ? (answer as Answers[A["kind"]]) : null;
}
