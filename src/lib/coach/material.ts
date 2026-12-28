/** What of his entries goes into a request. Everything that must never be sent stops here. */
import { addDays, eveningDate, type LocalDate, localDate, partOfDay } from "../day";
import type { Pillar, RecordOf } from "../records";
import { isMeeting } from "../situations";
import { levelsNow } from "./abilities";
import type { AskOf, EveningAnswer, Feared, Kind, Known, Line, Told } from "./asks";
import { whatLifts } from "./activities";
import { areas } from "./areas";
import { digest, isFelt } from "./digest";
import { notMe, sendable } from "./facts";
import { isPage, latestFirst } from "./journal";
import type { Origin } from "./origin";
import { isPattern, type Side } from "./playbook";
import { pastOf, read } from "./read";
import { soundsUnsafe } from "./safety";
import type { Scores } from "./sprint";
import { areaOf } from "./sunday";
import { told } from "./talk";
import { staysHere, usable, WINDOW } from "./tally";
import { lastTasks } from "./task";
import { rounds } from "./traits";

type Check = RecordOf<"mood_checks">;
type Profile = RecordOf<"profiles">;
/** What is saved on this device, and whether an AI may read it. */
export interface Material {
  checks: Check[];
  situations: RecordOf<"situations">[];
  sprint: RecordOf<"sprints"> | null;
  cards: RecordOf<"daily_cards">[];
  profiles: Profile[];
  activities: RecordOf<"activities">[];
  talk: RecordOf<"talk">[];
  facts: RecordOf<"facts">[];
  proofs: RecordOf<"proofs">[];
  traits: RecordOf<"traits">[];
  abilities: RecordOf<"app_settings">["abilities"];
  /** What he told about himself. */
  about: string | null;
  /** False while nobody answers. */
  reads: boolean;
  timeZone: string;
}
export interface Made<K extends Kind> {
  ask: AskOf<K>;
  /** The entries that go along, in that order, then the rows of his answers. Never sent, but kept with the answer. */
  read: string[];
  /** The lines of his profile that go along, in that order, so that one can be named by its number. */
  facts?: string[];
}

/** Whole entries up to this many characters: eight of the longest, and still well under what the server takes. */
const ROOM = 120_000;
/** His words, unless there are none or they are about danger. */
const safe = (text?: string | null): string | null => (text?.trim() && !soundsUnsafe(text) ? text : null);
const felt = (word: string | null) => (isFelt(word) ? word : null);

/** Nothing is hidden, so this is the one gate: not what is private or stays here, and not what is about danger. */
export const maySend = (entry: Check): entry is Check & { note: string } => !staysHere(entry) && safe(entry.note) !== null;

type Texts = Pick<Material, "checks" | "talk" | "reads">;
/** What would go along for this entry, or this row of answers. */
function textOf(id: string, { checks, talk, reads }: Texts): string | null {
  if (!reads) return null;
  const entry = checks.find((c) => c.id === id);
  if (entry) return maySend(entry) ? entry.note : null;
  const answer = talk.find((t) => t.id === id);
  return (answer && told([answer]).list[0]?.answer) ?? null;
}
/** After an answer came: every text it read is still there as it was, and may still be sent. */
export const stillThere = (read: string[], now: Texts, then: Texts): boolean =>
  read.every((id) => {
    const text = textOf(id, now);
    return text !== null && text === textOf(id, then);
  });

/** From longer ago it says little about now. */
const FRESH_DAYS = 28;
/** The AI's own words about his last week, as long as everything they came from may still be sent. */
function noticedIn(all: Material, date: LocalDate): string | null {
  const from = addDays(date, 1 - FRESH_DAYS);
  const found = all.profiles
    .filter((p) => p.local_date >= from && p.local_date <= date)
    .sort((a, b) => b.local_date.localeCompare(a.local_date))
    .find(({ week }) => week?.noticed?.trim() && week.read?.length && week.read.every((id) => textOf(id, all) !== null));
  return safe(found?.week?.noticed);
}

/** His own scores, as he last gave them. */
function areasIn(profiles: Profile[]): Known["areas"] {
  const rows = areas(profiles)?.rows;
  if (!rows) return undefined;
  const round = (back: number) => Object.fromEntries(rows.map((r) => [r.pillar, r.scores.at(back)])) as Scores;
  const days = rows.flatMap((r) => (r.days?.at(-1) == null ? [] : [[r.pillar, r.days.at(-1)] as [Pillar, number]]));
  return { scores: round(-1), before: rows[0].scores.length > 1 ? round(-2) : null, days: Object.fromEntries(days) };
}

/** How he sees himself, and what his plan works on. */
function traitsIn({ traits, sprint }: Material, date: LocalDate): Known["traits"] {
  const all = rounds(traits.filter((t) => t.local_date <= date));
  const now = all.at(-1);
  return now && { scores: now.scores, before: all.at(-2)?.scores ?? null, goals: sprint?.goals ?? [] };
}
const TASK_DAYS = 7;
const tasksIn = ({ cards }: Material, date: LocalDate): NonNullable<Known["tasks"]> =>
  lastTasks(cards, date, TASK_DAYS)
    .filter((t) => safe(t.task))
    .map(({ ago, task, said }) => ({ when: daysAgo(ago), task, said }));
function levelsIn({ abilities, sprint, proofs, checks }: Material, date: LocalDate): NonNullable<Known["levels"]> {
  return levelsNow({ settings: { abilities }, sprint, proofs, checks, today: date }).map(({ ability, level, focus, needsCare }) => ({
    ability,
    level,
    ...(focus && { focus: true as const }),
    ...(needsCare && { care: true as const }),
  }));
}

const MOST_FEARS = 10;
const FEARS_ROOM = 30_000;
/** What he feared before a meeting. After something hard, the fear goes along with its entry. */
function fearsIn({ situations, timeZone }: Material, date: LocalDate): Feared[] {
  const from = addDays(date, 1 - FRESH_DAYS);
  let left = FEARS_ROOM;
  return situations
    .filter((s) => isMeeting(s) && !s.is_private && s.local_date >= from && s.local_date <= date)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .flatMap((s) => {
      const [feared, went] = [safe(s.feared), safe(s.outcome)];
      const length = (feared?.length ?? 0) + (went?.length ?? 0);
      if (!feared || length > left) return [];
      left -= length;
      return [{ when: when(s, date, timeZone), feared, came: s.came_true ?? null, went }];
    })
    .slice(0, MOST_FEARS);
}

function known(all: Material, date: LocalDate): Known {
  return knownWith(all, date).known;
}
/** What the app knows, and which lines of his profile those are. */
function knownWith(all: Material, date: LocalDate): { known: Known; facts: string[] } {
  const from = addDays(date, 1 - WINDOW);
  const here = new Set(all.checks.filter(staysHere).map((c) => c.id));
  const about = safe(all.about);
  const { list } = told(all.talk);
  // Many lines rest on the same text, and to look at a long one takes a moment.
  const looked = new Map<string, boolean>();
  const may = ({ table, id }: Origin): boolean => {
    if (table === "app_settings") return !!about;
    if (!looked.has(id)) looked.set(id, textOf(id, all) !== null);
    return looked.get(id)!;
  };
  const lines = sendable(all.facts, may);
  const refusals = notMe(all.facts, may);
  const [scored, fears] = [areasIn(all.profiles.filter((p) => p.local_date <= date)), fearsIn(all, date)];
  const [traits, levels, tasks] = [traitsIn(all, date), levelsIn(all, date), tasksIn(all, date)];
  const known: Known = {
    ...(about && { about }),
    ...(list.length && { told: list }),
    ...(lines.length && { profile: lines.map(({ id: _, ...line }) => line) }),
    ...(refusals.length && { notMe: refusals }),
    ...(scored && { areas: scored }),
    ...(fears.length && { feared: fears }),
    ...(levels.length && { levels }),
    ...(traits && { traits }),
    ...(tasks.length && { tasks }),
    digest: digest({ checks: all.checks, situations: all.situations, sprint: all.sprint, date }),
    plan: (all.sprint?.feeling_shifts ?? []).map((s) => s.how).filter((how) => how.trim() && !soundsUnsafe(how)).slice(0, 3),
    missed: all.checks
      .filter((c) => c.local_date >= from && !staysHere(c))
      .flatMap(({ review }) => (review?.reply && "way" in review.reply && review.reply.missed ? [review.reply] : []))
      .slice(-5)
      .map(({ pattern, way }) => ({ pattern, way })),
    lifted: whatLifts(all.activities.filter((a) => a.local_date <= date && !here.has(a.mood_check_id ?? ""))),
    noticed: null,
  };
  return { known, facts: lines.map((l) => l.id) };
}
/** The one question back and his answer, if both may go. */
function askedIn({ review }: Check): Told | null {
  const { question, answer } = review?.back ?? {};
  return question && safe(question) && answer && safe(answer) ? { question, answer } : null;
}

function entryAsk<K extends "tough" | "good">(kind: K, entry: Check, all: Material, date: LocalDate): Made<K> | null {
  if (!all.reads || !maySend(entry)) return null;
  const pattern = entry.review?.pattern;
  const guess = read(entry.note, { felt: entry.side, past: pastOf(all.checks, entry.id) }).feeling;
  const ask = {
    kind,
    ...(isPage(entry) && { when: when(entry, date, all.timeZone) }),
    text: entry.note,
    // Only what he named himself. The AI would keep to the app's guess as if it were his.
    feeling: entry.emotion !== guess ? felt(entry.emotion) : null,
    pattern: isPattern(pattern) ? pattern : null,
    ...(askedIn(entry) && { asked: askedIn(entry)! }),
    known: known(all, date),
  };
  return { ask: ask as AskOf<K>, read: [entry.id] };
}
export const toughAsk = (entry: Check, all: Material, date: LocalDate) => entryAsk("tough", entry, all, date);
export const goodAsk = (entry: Check, all: Material, date: LocalDate) => entryAsk("good", entry, all, date);

const NOTHING = { checks: [], situations: [], sprint: null, cards: [], profiles: [], activities: [], talk: [], facts: [], proofs: [], traits: [], abilities: null, about: null };
/** When only a warning would be shown: the entry alone. All that he told would cost the same as for a reply. */
export const dangerAsk = (entry: Check, { reads, timeZone }: Material, date: LocalDate) =>
  entryAsk(entry.side === "good" ? "good" : "tough", entry, { ...NOTHING, reads, timeZone }, date);

/** The same request for an invented entry, with nothing of his in it. */
export function exampleAsk({ side, text }: { side: Side; text: string }): AskOf<"tough" | "good"> {
  const known_ = known({ ...NOTHING, reads: true, timeZone: "UTC" }, "2026-01-01");
  return { kind: side, text, feeling: null, pattern: read(text, { felt: side, past: [] }).pattern, known: known_ };
}

const daysAgo = (days: number) => (days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`);
/** "today, morning", or "40 days ago, journal". Never a date or a clock time. */
function when(entry: Pick<Check, "local_date" | "created_at"> & Partial<Pick<Check, "source">>, date: LocalDate, timeZone: string): string {
  const days = Math.min(9_999, Math.max(0, Math.round((Date.parse(date) - Date.parse(entry.local_date)) / 86_400_000)));
  const part = entry.source === "journal" ? "journal" : partOfDay(new Date(entry.created_at), timeZone);
  return `${daysAgo(days)}, ${part}`;
}

/**
 * Whether it is one of the last days. A page from his journal is, from the day he pasted it, however old its own day
 * is. In the morning only the page of the evening before comes in late: an older one waits for the next evening.
 */
function isLately(entry: Check, from: LocalDate, date: LocalDate, timeZone: string): boolean {
  if (entry.local_date > date) return false;
  if (!isPage(entry) || entry.local_date === date) return entry.local_date >= from;
  const pasted = eveningDate(new Date(entry.created_at), timeZone);
  return pasted >= from && pasted <= date;
}

/**
 * The entries that may go and fit, whole ones only, the newest first. When there is no room for all: the last two
 * days, then what no evening has read yet, then the newest.
 */
function linesOf(all: Material, date: LocalDate, isIn: (entry: Check) => boolean, room = ROOM): { lines: Line[]; read: string[] } {
  const near = addDays(date, -1);
  const had = new Set(all.cards.filter((c) => c.local_date <= date).flatMap((c) => c.coach?.read ?? []));
  const isFresh = (c: Check) => isPage(c) && c.local_date < near && !had.has(c.id);
  const rank = (c: Check) => (c.local_date >= near ? 0 : isFresh(c) ? 1 : 2);
  const found: { entry: Check; line: Line }[] = [];
  let left = room;
  const inTurn = all.checks.filter(isIn).sort((a, b) => rank(a) - rank(b) || latestFirst(a, b));
  for (const entry of all.reads ? inTurn : []) {
    if (!maySend(entry) || !entry.side) continue;
    const mine = all.situations.filter((s) => s.mood_check_id === entry.id && !s.is_private);
    // Both from the same one: a fear never stands next to how something else went.
    const one = mine.find((s) => safe(s.outcome)) ?? mine.find((s) => safe(s.feared));
    const [feared, went] = [safe(one?.feared), safe(one?.outcome)];
    const asked = askedIn(entry);
    const line: Line = {
      when: when(entry, date, all.timeZone),
      side: entry.side,
      feeling: felt(entry.emotion),
      text: entry.note,
      ...(feared && { feared }),
      ...(went && { went }),
      ...(asked && { asked }),
      ...(isFresh(entry) && { fresh: true as const }),
    };
    const length = line.text.length + (feared?.length ?? 0) + (went?.length ?? 0) + (asked?.answer.length ?? 0);
    // One long evening must not hide the days before it.
    if (length > left) continue;
    left -= length;
    found.push({ entry, line });
  }
  found.sort((a, b) => latestFirst(a.entry, b.entry));
  return { lines: found.map((f) => f.line), read: found.map((f) => f.entry.id) };
}
const lately = (all: Material, date: LocalDate, days: number) =>
  linesOf(all, date, (c) => isLately(c, addDays(date, 1 - days), date, all.timeZone));

/** For the advice, a night belongs to the evening before it: what he writes at 1 am is his newest word, not tomorrow's. */
export const byEvening = (checks: Check[], timeZone: string): Check[] =>
  checks.map((c) => {
    if (isPage(c)) return c;
    const at = new Date(c.created_at);
    return localDate(at, timeZone) === c.local_date ? { ...c, local_date: eveningDate(at, timeZone) } : c;
  });
const evenings = (all: Material): Material => ({ ...all, checks: byEvening(all.checks, all.timeZone) });

/** The entries that the advice for the day after `date` goes by. */
export const eveningRead = (all: Material, date: LocalDate): string[] => lately(evenings(all), date, WINDOW).read;
/** What the AI said for a day, if it still goes by everything written before that day. */
export function freshFor(saved: Material, day: LocalDate): EveningAnswer | null {
  const had = saved.cards.find((c) => c.local_date === day)?.coach;
  if (!had?.remember || !usable(had, saved.checks)) return null;
  // The same entries, whatever their order: a page from his journal can be moved to another day.
  const [now, then] = [eveningRead(saved, addDays(day, -1)), had.read].map((ids) => ids.toSorted().join());
  return now === then ? had : null;
}

export function eveningAsk(saved: Material, date: LocalDate): Made<"evening"> | null {
  const all = evenings(saved);
  const { lines, read } = lately(all, date, WINDOW);
  if (!lines.length) return null;
  // Such a request is made anew right before it goes, so only there can such a text not be outdated.
  const noticed = noticedIn(all, date);
  return { ask: { kind: "evening", lines, known: { ...known(all, date), noticed } }, read };
}

/** Everything at once: his last days and all that is known, and whether there are words of his in it. */
function everything(saved: Material, date: LocalDate, days: number) {
  const all = evenings(saved);
  const { lines, read } = lately(all, date, days);
  const { known: knew, facts } = knownWith(all, date);
  const knows = { ...knew, noticed: noticedIn(all, date) };
  return {
    parts: { lines, known: knows },
    facts,
    read: [...read, ...told(all.talk).read],
    words: saved.reads && !!(lines.length || knows.about || knows.told),
  };
}
/** Null when there is nothing to read yet. */
export function speedAsk(saved: Material, date: LocalDate): Made<"speed"> | null {
  const { parts, read, words } = everything(saved, date, WINDOW);
  if (!saved.reads || (!words && !parts.known.areas && !parts.known.plan.length)) return null;
  return { ask: { kind: "speed", ...parts }, read };
}
const MONTH = 30;
/** The next page of the first talk. Null when there is nothing to build on: then the app asks its own. */
export function talkAsk(saved: Material, date: LocalDate, left: number): Made<"talk"> | null {
  const { parts, read, words } = everything(saved, date, MONTH);
  const skipped = saved.talk.flatMap((t) => (t.skipped && !t.answer && safe(t.question) ? [t.question!] : [])).slice(-20);
  return words ? { ask: { kind: "talk", ...parts, skipped, left }, read } : null;
}
/** New lines for his profile. */
export function profileAsk(saved: Material, date: LocalDate): Made<"profile"> | null {
  const { parts, read, words } = everything(saved, date, MONTH);
  return words ? { ask: { kind: "profile", ...parts }, read } : null;
}
/** A plan for 30 days, from all of it. */
export function monthAsk(saved: Material, date: LocalDate, scores: Scores): Made<"month"> | null {
  const { parts, read, words } = everything(saved, date, MONTH);
  return words ? { ask: { kind: "month", scores, ...parts }, read } : null;
}

/** Which of his talk answers are from this Sunday, counted from 1. */
const saidOn = (saved: Material, sunday: LocalDate): number[] => {
  const mine = new Set(saved.talk.filter((t) => t.kind === "sunday" && t.local_date === sunday).map((t) => t.id));
  return told(saved.talk).read.flatMap((id, i) => (mine.has(id) ? [i + 1] : [])).slice(-MOST_SAID);
};
const MOST_SAID = 20;
/** One page of questions about his week. He can be asked until Tuesday, so today counts and not the Sunday. */
export function sundayAsk(saved: Material, date: LocalDate, sunday: LocalDate, page: 2 | 3): Made<"sunday"> | null {
  const { parts, read, words } = everything(saved, date, MONTH);
  return words ? { ask: { kind: "sunday", page, area: areaOf(sunday), said: saidOn(saved, sunday), ...parts }, read } : null;
}
export function reviewAsk(saved: Material, date: LocalDate, sunday: LocalDate, pair: boolean): Made<"review"> | null {
  const { parts, read, facts, words } = everything(saved, date, MONTH);
  return words ? { ask: { kind: "review", said: saidOn(saved, sunday), pair, ...parts }, read, facts } : null;
}
/** What he wants to say or send. It is no entry, so nothing keeps it. */
export function messageAsk(text: string, saved: Material, date: LocalDate): Made<"message"> | null {
  return saved.reads && safe(text) ? { ask: { kind: "message", text, known: known(saved, date) }, read: [] } : null;
}
