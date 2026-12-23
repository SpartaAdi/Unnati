/** What of his entries goes into a request. Everything that must never be sent stops here. */
import { addDays, type LocalDate, localMinutes } from "../day";
import type { RecordOf } from "../records";
import type { AskOf, Known, Line } from "./asks";
import { digest, staysHere } from "./digest";
import { FEELINGS, isPattern, type Side } from "./playbook";
import { isPractice } from "./practices";
import { pastOf, read } from "./read";
import { soundsUnsafe } from "./safety";
import { WINDOW } from "./tally";

type Check = RecordOf<"mood_checks">;
/** What is saved on this device, and since when Gemini may read. */
export interface Material {
  checks: Check[];
  situations: RecordOf<"situations">[];
  sprint: RecordOf<"sprints"> | null;
  cards: RecordOf<"daily_cards">[];
  since: string | null;
  timeZone: string;
}
export interface Made<K extends "tough" | "good" | "evening" | "week"> {
  ask: AskOf<K>;
  /** The entries that go along. Never sent, but kept with the answer. */
  read: string[];
}

/** Whole entries up to this many characters, so that a request stays well under what the server takes. */
const ROOM = 40_000;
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

function known(all: Material, date: LocalDate): Known {
  const from = addDays(date, 1 - WINDOW);
  const card = all.cards
    .filter((c) => c.local_date <= date && isPractice(c.practice))
    .sort((a, b) => a.local_date.localeCompare(b.local_date))
    .at(-1);
  return {
    digest: digest({ checks: all.checks, situations: all.situations, sprint: all.sprint, date }),
    plan: (all.sprint?.feeling_shifts ?? []).map((s) => s.how).filter((how) => how.trim() && !soundsUnsafe(how)).slice(0, 3),
    missed: all.checks
      .filter((c) => c.local_date >= from && !staysHere(c))
      .flatMap(({ review }) => (review?.reply && "way" in review.reply && review.reply.missed ? [review.reply] : []))
      .slice(-5)
      .map(({ pattern, way }) => ({ pattern, way })),
    practice: card?.practice ? { key: card.practice, done: card.practice_done } : null,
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
  const nothing = { checks: [], situations: [], sprint: null, cards: [], since: null, timeZone: "UTC" };
  return { kind: side, text, feeling: null, pattern: read(text, { felt: side, past: [] }).pattern, known: known(nothing, "2026-01-01") };
}

/** "today, morning". Never a date or a clock time. */
function when(entry: Check, date: LocalDate, timeZone: string): string {
  const days = Math.max(0, Math.round((Date.parse(date) - Date.parse(entry.local_date)) / 86_400_000));
  const hour = localMinutes(new Date(entry.created_at), timeZone) / 60;
  const part = hour >= 5 && hour < 12 ? "morning" : hour >= 12 && hour < 17 ? "afternoon" : hour >= 17 && hour < 21 ? "evening" : "night";
  return `${days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`}, ${part}`;
}

function daysAsk<K extends "evening" | "week">(kind: K, all: Material, date: LocalDate, days: number): Made<K> | null {
  const from = addDays(date, 1 - days);
  const lines: Line[] = [];
  const taken: string[] = [];
  let room = ROOM;
  const newest = all.checks
    .filter((c) => c.local_date >= from && c.local_date <= date)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  for (const entry of newest) {
    if (!maySend(entry, all.since) || !entry.side) continue;
    const went = all.situations.find((s) => s.mood_check_id === entry.id && !s.is_private && s.outcome?.trim())?.outcome;
    const line: Line = {
      when: when(entry, date, all.timeZone),
      side: entry.side,
      feeling: LABELS.includes(entry.emotion) ? entry.emotion : null,
      text: entry.note,
      ...(went && !soundsUnsafe(went) && { went }),
    };
    room -= line.text.length + (line.went?.length ?? 0);
    if (room < 0) break;
    lines.push(line);
    taken.push(entry.id);
  }
  return lines.length ? { ask: { kind, lines, known: known(all, date) } as AskOf<K>, read: taken } : null;
}
export const eveningAsk = (all: Material, date: LocalDate) => daysAsk("evening", all, date, 7);
export const weekAsk = (all: Material, sunday: LocalDate) => daysAsk("week", all, sunday, 30);
