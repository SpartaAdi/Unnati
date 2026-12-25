/** What of his entries goes into a request. Everything that must never be sent stops here. */
import { addDays, eveningDate, type LocalDate, localDate, partOfDay } from "../day";
import type { RecordOf } from "../records";
import type { AskOf, Known, Line, Told } from "./asks";
import { whatLifts } from "./activities";
import { digest, staysHere } from "./digest";
import { confirmed, drivers, refused } from "./drives";
import { FEELINGS, isPattern, type Pattern, type Side } from "./playbook";
import { isPractice } from "./practices";
import { pastOf, read } from "./read";
import { soundsUnsafe } from "./safety";
import { WINDOW } from "./tally";

type Check = RecordOf<"mood_checks">;
type Profile = RecordOf<"profiles">;
/** What is saved on this device, and since when Gemini may read. */
export interface Material {
  checks: Check[];
  situations: RecordOf<"situations">[];
  sprint: RecordOf<"sprints"> | null;
  cards: RecordOf<"daily_cards">[];
  profiles: Profile[];
  activities: RecordOf<"activities">[];
  since: string | null;
  timeZone: string;
}
export interface Made<K extends "tough" | "good" | "evening" | "week"> {
  ask: AskOf<K>;
  /** The entries that go along, in that order, then the rows of his answers. Never sent, but kept with the answer. */
  read: string[];
}

/** Whole entries up to this many characters: eight of the longest, and still well under what the server takes. */
const ROOM = 120_000;
const LABELS: readonly (string | null)[] = [...FEELINGS.good, ...FEELINGS.tough];

export function maySend(entry: Check, since: string | null): entry is Check & { note: string } {
  const { created_at, note } = entry;
  return (
    since !== null &&
    Date.parse(created_at) >= Date.parse(since) &&
    !staysHere(entry) &&
    !!note?.trim() &&
    !soundsUnsafe(note)
  );
}

/** An answer to the weekly question, under the same rules as an entry. */
function toldIn({ interview }: Profile, since: string | null): Told | null {
  const { question, answer, at, kept } = interview?.at(-1) ?? {};
  if (since === null || kept || !question || !answer?.trim() || !at || soundsUnsafe(answer)) return null;
  return Date.parse(at) >= Date.parse(since) ? { question, answer } : null;
}
type Texts = Pick<Material, "checks" | "profiles" | "since">;
/** What would go along for this entry, or this row of answers. */
function textOf(id: string, { checks, profiles, since }: Texts): string | null {
  const entry = checks.find((c) => c.id === id);
  if (entry) return maySend(entry, since) ? entry.note : null;
  const row = profiles.find((p) => p.id === id);
  return (row && toldIn(row, since)?.answer) ?? null;
}
/** After an answer came: every text it read is still there as it was, and may still be sent. */
export const stillThere = (read: string[], now: Texts, then: Texts): boolean =>
  read.every((id) => {
    const text = textOf(id, now);
    return text !== null && text === textOf(id, then);
  });

const safeThoughts = (thoughts: { pattern: Pattern; thought: string }[], most: number) =>
  thoughts
    .filter((t) => t.thought.trim() && !soundsUnsafe(t.thought))
    .slice(0, most)
    .map(({ pattern, thought }) => ({ pattern, thought }));

/** From longer ago it says little about now. */
const FRESH_DAYS = 28;
/**
 * Gemini's own words about his last week, as long as everything they came from may still be sent. They can speak of
 * a belief, so they wait until he has said "That's me" to every one of that week.
 */
function noticedIn(all: Material, date: LocalDate): string | null {
  const from = addDays(date, 1 - FRESH_DAYS);
  const found = all.profiles
    .filter((p) => p.local_date >= from && p.local_date <= date)
    .sort((a, b) => b.local_date.localeCompare(a.local_date))
    .find(({ week, beliefs }) => week?.noticed?.trim() && week.read?.length && week.read.every((id) => textOf(id, all) !== null) && (beliefs ?? []).every((b) => b.mine));
  const said = found?.week?.noticed ?? null;
  return said && !soundsUnsafe(said) ? said : null;
}

function known(all: Material, date: LocalDate): Known {
  const from = addDays(date, 1 - WINDOW);
  const card = all.cards
    .filter((c) => c.local_date <= date && isPractice(c.practice))
    .sort((a, b) => a.local_date.localeCompare(b.local_date))
    .at(-1);
  const here = new Set(all.checks.filter(staysHere).map((c) => c.id));
  return {
    digest: digest({ checks: all.checks, situations: all.situations, sprint: all.sprint, date }),
    plan: (all.sprint?.feeling_shifts ?? []).map((s) => s.how).filter((how) => how.trim() && !soundsUnsafe(how)).slice(0, 3),
    missed: all.checks
      .filter((c) => c.local_date >= from && !staysHere(c))
      .flatMap(({ review }) => (review?.reply && "way" in review.reply && review.reply.missed ? [review.reply] : []))
      .slice(-5)
      .map(({ pattern, way }) => ({ pattern, way })),
    practice: card?.practice ? { key: card.practice, done: card.practice_done } : null,
    lifted: whatLifts(all.activities.filter((a) => a.local_date <= date && !here.has(a.mood_check_id ?? ""))),
    mine: safeThoughts(confirmed(all.profiles), 3),
    noticed: null,
  };
}

function entryAsk<K extends "tough" | "good">(kind: K, entry: Check, all: Material, date: LocalDate): Made<K> | null {
  if (!maySend(entry, all.since)) return null;
  const pattern = entry.review?.pattern;
  const guess = read(entry.note, { felt: entry.side, past: pastOf(all.checks, entry.id) }).feeling;
  const ask = {
    kind,
    text: entry.note,
    // Only what he named himself. Gemini would keep to the app's guess as if it were his.
    feeling: entry.emotion !== guess && LABELS.includes(entry.emotion) ? entry.emotion : null,
    pattern: isPattern(pattern) ? pattern : null,
    known: known(all, date),
  };
  return { ask: ask as AskOf<K>, read: [entry.id] };
}
export const toughAsk = (entry: Check, all: Material, date: LocalDate) => entryAsk("tough", entry, all, date);
export const goodAsk = (entry: Check, all: Material, date: LocalDate) => entryAsk("good", entry, all, date);

/** The same request for an invented entry, with nothing of his in it. */
export function exampleAsk({ side, text }: { side: Side; text: string }): AskOf<"tough" | "good"> {
  const nothing = { checks: [], situations: [], sprint: null, cards: [], profiles: [], activities: [], since: null, timeZone: "UTC" };
  return { kind: side, text, feeling: null, pattern: read(text, { felt: side, past: [] }).pattern, known: known(nothing, "2026-01-01") };
}

/** "today, morning". Never a date or a clock time. */
function when(entry: Check, date: LocalDate, timeZone: string): string {
  const days = Math.max(0, Math.round((Date.parse(date) - Date.parse(entry.local_date)) / 86_400_000));
  const part = partOfDay(new Date(entry.created_at), timeZone);
  return `${days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`}, ${part}`;
}

/** The newest entries that may go and fit, whole ones only. */
function linesOf(all: Material, date: LocalDate, days: number, room = ROOM): { lines: (Line & { about: Pattern | null })[]; read: string[] } {
  const from = addDays(date, 1 - days);
  const lines: (Line & { about: Pattern | null })[] = [];
  const read: string[] = [];
  let left = room;
  const newest = all.checks
    .filter((c) => c.local_date >= from && c.local_date <= date)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  for (const entry of newest) {
    if (!maySend(entry, all.since) || !entry.side) continue;
    const mine = all.situations.filter((s) => s.mood_check_id === entry.id && !s.is_private);
    const safe = (text?: string | null) => (text?.trim() && !soundsUnsafe(text) ? text : null);
    // Both from the same one: a fear never stands next to how something else went.
    const one = mine.find((s) => safe(s.outcome)) ?? mine.find((s) => safe(s.feared));
    const [feared, went] = [safe(one?.feared), safe(one?.outcome)];
    const pattern = entry.review?.pattern;
    const line = {
      when: when(entry, date, all.timeZone),
      side: entry.side,
      feeling: LABELS.includes(entry.emotion) ? entry.emotion : null,
      text: entry.note,
      ...(feared && { feared }),
      ...(went && { went }),
      // What he wrote to feel better is read, but it is not one more of these.
      about: isPattern(pattern) && entry.source !== "activity" ? pattern : null,
    };
    const length = line.text.length + (feared?.length ?? 0) + (went?.length ?? 0);
    // One long evening must not hide the days before it.
    if (length > left) continue;
    left -= length;
    lines.push(line);
    read.push(entry.id);
  }
  return { lines, read };
}

/** For the advice, a night belongs to the evening before it: what he writes at 1 am is his newest word, not tomorrow's. */
export const byEvening = (checks: Check[], timeZone: string): Check[] =>
  checks.map((c) => {
    const at = new Date(c.created_at);
    return localDate(at, timeZone) === c.local_date ? { ...c, local_date: eveningDate(at, timeZone) } : c;
  });
const evenings = (all: Material): Material => ({ ...all, checks: byEvening(all.checks, all.timeZone) });

/** The entries that the advice for the day after `date` goes by. */
export const eveningRead = (all: Material, date: LocalDate): string[] => linesOf(evenings(all), date, WINDOW).read;

export function eveningAsk(saved: Material, date: LocalDate): Made<"evening"> | null {
  const all = evenings(saved);
  const { lines, read } = linesOf(all, date, WINDOW);
  if (!lines.length) return null;
  // The only request that is made anew right before it goes, so only here can such a text not be outdated.
  const noticed = noticedIn(all, date);
  return { ask: { kind: "evening", lines: lines.map(({ about: _, ...line }) => line), known: { ...known(all, date), noticed } }, read };
}

const LEAST = 3;
const MOST_TOLD = 5;
const MOST_REFUSED = 10;
export function weekAsk(all: Material, sunday: LocalDate): Made<"week"> | null {
  const answers = all.profiles
    .filter((p) => p.local_date <= sunday)
    .sort((a, b) => b.local_date.localeCompare(a.local_date))
    .flatMap((p) => {
      const told = toldIn(p, all.since);
      return told ? [{ id: p.id, told }] : [];
    })
    .slice(0, MOST_TOLD);
  const { lines, read } = linesOf(all, sunday, 30, ROOM - answers.reduce((n, a) => n + a.told.answer.length, 0));
  if (!lines.length) return null;
  const his = confirmed(all.profiles).map((d) => d.pattern);
  const enough = (pattern: Pattern) => lines.filter((l) => l.side === "tough" && l.about === pattern).length >= LEAST;
  return {
    ask: {
      kind: "week",
      lines,
      known: known(all, sunday),
      explain: drivers(all, sunday).map((d) => d.pattern).filter((p) => !his.includes(p) && enough(p)),
      told: answers.map((a) => a.told),
      refused: safeThoughts(refused(all.profiles), MOST_REFUSED),
    },
    read: [...read, ...answers.map((a) => a.id)],
  };
}
