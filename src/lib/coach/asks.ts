/**
 * The nine things an AI is asked, and what counts as an answer. `question` comes only from an older copy of the app.
 * The device makes a request, the server reads it again with `readAsk`, and only what `readAnswer` lets
 * through is ever shown. One unknown field or label and all of it is refused.
 * Nothing of his is hidden. Only an older copy of the app still sends placeholders for names.
 */
import type { Pillar } from "../records";
import { ACTIVITY_KEYS, isActivity, type Lift, type Todo } from "./activities";
import { type Digest, isFelt, readDigest } from "./digest";
import { type FoundFact, isPart, type KnownLine, type More, PART_KEYS, PARTS } from "./facts";
import { CHOICE_KEYS, type Choice, FEELINGS, type Feeling, isPattern, isStep, type Pattern, type Side, type Step } from "./playbook";
import { CONTACT, PLACEHOLDER } from "./placeholders";
import { isPractice, type Practice } from "./practices";
import { sameThought } from "./drives";
import { soundsUnsafe } from "./safety";
import { PILLAR_KEYS, type Scores } from "./sprint";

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
  /** A page from his journal about an earlier day, which no evening has read yet. */
  fresh?: true;
}
export interface Thought {
  pattern: Pattern;
  thought: string;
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
  practice: { key: Practice; done: boolean | null } | null;
  /** What he did to feel better, and how often it got lighter. */
  lifted?: Lift[];
  /** The thoughts he confirmed with "That's me". */
  mine: Thought[];
  /** What the AI noticed in his last week. */
  noticed: string | null;
}
interface Setup {
  scores: Scores;
  told: Told[];
}
interface Entry {
  /** Only for a page from his journal: "yesterday, journal". */
  when?: string;
  text: string;
  feeling: string | null;
  pattern: Pattern | null;
  known: Known;
}
interface Days {
  lines: Line[];
  known: Known;
}
/** `told` is empty now: everything he told is in `known`. An older copy sends three answers and nothing else. */
interface Plan extends Setup {
  lines?: Line[];
  known?: Known;
}
interface Talk extends Days {
  /** Questions he left out. */
  skipped: string[];
  left: number;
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
  plan: Plan;
  tough: Entry;
  good: Entry;
  evening: Days;
  week: Week;
  /** Everything at once, for an AI that takes over. */
  speed: Days;
  /** The next page of the first talk. */
  talk: Talk;
  /** New lines for his profile. */
  profile: Days;
}
export const KINDS = ["question", "plan", "tough", "good", "evening", "week", "speed", "talk", "profile"] as const;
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
  /** "Not quite right." Added here, never by the AI. */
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
  /** What this day adds to his profile. */
  grow?: FoundFact[];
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
  /** What it understood about him, a few sentences. */
  speed: { understood: string[] };
  /** None: nothing important is missing any more. */
  talk: { questions: string[] } | Danger;
  profile: { lines: FoundFact[] } | Danger;
}
/** The ids of the entries an answer was made from. Once one of them is gone, so is the answer. */
export interface Read {
  read: string[];
}

/** On one page of the talk. */
export const MOST_AT_ONCE = 3;
const MOST_LINES = PART_KEYS.reduce((n, part) => n + PARTS[part].most, 0);
/** From one evening. */
export const MOST_GROW = 3;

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
    practice: orNull((p) => has(p, { key: isPractice, done: orNull((d) => typeof d === "boolean") })),
    mine: (m) => isList(m, 0, 3, isThought),
    noticed: orNull(isText(600)),
  }, {
    lifted: (l) => isList(l, 0, ACTIVITY_KEYS.length, (one) => has(one, { activity: isActivity, helped: isTimes, tried: isTimes })),
    about: isText(ENTRY),
    told: (t) => isList(t, 1, 300, isTold),
    profile: (p) => isList(p, 1, 200, isKnownLine),
    notMe: (n) => isList(n, 1, 20, isText(300)),
    areas: (a) => has(a, { scores: isScores, before: orNull(isScores), days: isDays }),
    feared: (f) => isList(f, 1, 10, isFeared),
  });
const isLine = (more: Record<string, (item: unknown) => boolean> = {}) => (v: unknown) =>
  hasSome(
    v,
    { ...more, when: isWhen, side: (s) => s === "good" || s === "tough", feeling: orNull(isFelt), text: isText(ENTRY) },
    { feared: isText(ENTRY), went: isText(ENTRY), fresh: (f) => f === true },
  );
const isOne = (kind: Kind) => (v: unknown) => v === kind;

/** For the server: a request, or nothing. */
export function readAsk(value: unknown): Ask | null {
  const kind = isRow(value) ? KINDS.find((k) => k === value.kind) : undefined;
  if (!kind) return null;
  const setup = { scores: isScores, told: (t: unknown) => isList(t, 1, 3, isTold) };
  const entry = { text: isText(ENTRY), feeling: orNull(isFelt), pattern: orNull(isPattern), known: isKnown };
  const days = { lines: (l: unknown) => isList(l, 1, 400, isLine()), known: isKnown };
  const speed = { lines: (l: unknown) => isList(l, 0, 400, isLine()), known: isKnown };
  const week = {
    lines: (l: unknown) => isList(l, 1, 400, isLine({ about: orNull(isPattern) })),
    known: isKnown,
    explain: (e: unknown) => isList(e, 0, 3, isPattern),
    told: (t: unknown) => isList(t, 0, 5, isTold),
    refused: (r: unknown) => isList(r, 0, 10, isThought),
  };
  const talk = {
    ...speed,
    skipped: (s: unknown) => isList(s, 0, 20, isText(300)),
    left: (n: unknown) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 20,
  };
  const knows = isRow(value) && Object.hasOwn(value, "known");
  const plan = knows ? { ...setup, ...speed, told: (t: unknown) => isList(t, 0, 0, isTold) } : setup;
  const fields = { question: setup, plan, tough: entry, good: entry, evening: days, week, speed, talk, profile: speed }[kind];
  const isPageDay = (w: unknown) => isWhen(w) && PAGE.test(w as string);
  return hasSome(value, { kind: isOne(kind), ...fields }, fields === entry ? { when: isPageDay } : {}) ? (value as unknown as Ask) : null;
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
      ...growing(value.grow),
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
  };
  const growing = (from: unknown): Pick<EveningAnswer, "grow"> => {
    const grow = Array.isArray(from) ? factsIn(from, MOST_GROW, ["entry"]) : [];
    return grow.length ? { grow } : {};
  };
  /** Lines for his profile. Like the reasons below: one that is wrong is left out, and the others stay. */
  const factsIn = (from: unknown[], most: number, places: FoundFact["from"][number]["in"][]): FoundFact[] => {
    const { known: knows, lines } = ask as AskOf<"profile">;
    const there = { about: knows.about ? 1 : 0, told: knows.told?.length ?? 0, entry: lines.length };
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
        // The words themselves are looked up on the device.
        const sources = (Array.isArray(d.from) ? d.from.filter(isRow) : []).flatMap(({ in: at, n, words }) => {
          const place = places.find((p) => p === at);
          const right = place && Number.isInteger(n) && (n as number) >= 1 && (n as number) <= there[place];
          return right && typeof words === "string" && words.trim() && words.length <= 400 ? [{ in: place, n: n as number, words }] : [];
        });
        if (!isPart(d.part) || line === null || !sources.length || (d.part === "drives" && !more)) return [];
        return [{ part: d.part, line, more, from: sources.slice(0, 3) }];
      })
      .slice(0, most);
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
