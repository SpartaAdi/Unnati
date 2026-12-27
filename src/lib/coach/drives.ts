/**
 * What drives him: the patterns that come up most, the thought behind each, and what he said about it himself.
 * The app counts and looks things up. The AI only finds words, and they are his after "That's me".
 */
import { addDays, type LocalDate, localDate, type Part, partOfDay } from "../day";
import type { RecordOf } from "../records";
import type { FoundDrive } from "./asks";
import { staysHere } from "./digest";
import { latestFirst, timed } from "./journal";
import { isPattern, type Pattern, type Place, PLAYBOOK } from "./playbook";
import { moments } from "./tally";

type Check = RecordOf<"mood_checks">;
type Situation = RecordOf<"situations">;
type Profile = RecordOf<"profiles">;

/** Counted up to and including one Sunday. */
export interface Driver {
  pattern: Pattern;
  times: number;
  /** Where and when more than half of them happen. */
  place: Place | null;
  part: Part | null;
  /** The middle one, from written to closed. */
  hours: number | null;
  /** Ids, the newest first. */
  entries: string[];
  proof: { said: string[]; calm: string[] };
}
export interface Drive {
  pattern: Pattern;
  trigger: string | null;
  thought: string;
  does: string | null;
  truer: string;
  origin: Origin | null;
  /** true: "That's me". false: "Not me". null: he took back what he said. */
  mine?: boolean | null;
}
/** Where he wrote it. Looked up each time and never copied. `check` tells whether those words are still there. */
export interface Origin {
  table: "mood_checks" | "profiles" | "talk" | "app_settings";
  id: string;
  from: number;
  to: number;
  check: string;
}
/** The weekly question. An empty answer: he skipped it. */
export interface Asked {
  question: string;
  answer: string;
  at: string;
  /** "Keep this one here": never sent. */
  kept?: boolean;
}

const DAYS = 30;
const LEAST = 3;
const MOST = 3;
const HOUR_MS = 3_600_000;

const middle = (numbers: number[]): number | null =>
  numbers.length < LEAST ? null : numbers.sort((a, b) => a - b)[Math.floor(numbers.length / 2)];
/** The one that more than half of them are. */
function mostOf<T>(all: (T | null | undefined)[]): T | null {
  for (const one of new Set(all)) if (one != null && all.filter((a) => a === one).length > all.length / 2) return one;
  return null;
}
const isClosed = (s: Situation) => !s.is_private && !!s.choice && !!s.closed_at;
const hoursOf = (s: Situation) => (Date.parse(s.closed_at!) - Date.parse(s.created_at)) / HOUR_MS;
const sameDay = (s: Situation, timeZone: string) =>
  isClosed(s) && s.choice === "say" && localDate(new Date(s.closed_at!), timeZone) === localDate(new Date(s.created_at), timeZone);

/** Three hard moments on three days, or it is not a pattern yet. What he keeps here counts: this stays on the device. */
export function drivers(
  { checks, situations, timeZone }: { checks: Check[]; situations: Situation[]; timeZone: string },
  sunday: LocalDate,
): Driver[] {
  const from = addDays(sunday, 1 - DAYS);
  const found = new Map<Pattern, Check[]>();
  for (const c of moments(checks)) {
    const pattern = c.review?.pattern;
    if (c.is_private || !isPattern(pattern) || c.local_date < from || c.local_date > sunday) continue;
    found.set(pattern, [...(found.get(pattern) ?? []), c]);
  }
  return [...found]
    .map(([pattern, all]) => {
      const newest = all.sort(latestFirst);
      const hard = newest.filter((c) => c.side === "tough");
      const entries = hard.map((c) => c.id);
      const mine = situations.filter((s) => entries.includes(s.mood_check_id ?? ""));
      return {
        days: new Set(hard.map((c) => c.local_date)).size,
        pattern,
        times: hard.length,
        place: mostOf(hard.map((c) => c.review?.place)),
        part: mostOf(timed(hard).map((c) => partOfDay(new Date(c.created_at), timeZone))),
        hours: middle(mine.filter(isClosed).map(hoursOf)),
        entries,
        proof: {
          said: entries.filter((id) => mine.some((s) => s.mood_check_id === id && sameDay(s, timeZone))),
          calm: newest.filter((c) => c.side === "good").map((c) => c.id),
        },
      };
    })
    .filter((d) => d.days >= LEAST)
    .sort((a, b) => b.times - a.times)
    .slice(0, MOST)
    .map(({ days: _, ...driver }) => driver);
}

const plain = (thought: string) => thought.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
/** The same thought, apart from capitals, spaces and marks. */
export const sameThought = (a: string, b: string): boolean => plain(a) === plain(b);
const newestFirst = (profiles: Profile[]) => [...profiles].sort((a, b) => b.local_date.localeCompare(a.local_date));

/** The last thing he said about each pattern. */
function decided(profiles: Profile[]): Map<Pattern, Drive & { on: LocalDate }> {
  const last = new Map<Pattern, Drive & { on: LocalDate }>();
  for (const { beliefs, local_date } of newestFirst(profiles))
    for (const d of beliefs ?? []) if (d.mine !== undefined && !last.has(d.pattern)) last.set(d.pattern, { ...d, on: local_date });
  return last;
}
/** The newest first. */
export const confirmed = (profiles: Profile[]): Drive[] =>
  [...decided(profiles).values()].filter((d) => d.mine).map(({ on: _, ...drive }) => drive);

/** Every thought that he said is not him, the newest first. */
export const refused = (profiles: Profile[]): { pattern: Pattern; thought: string }[] =>
  newestFirst(profiles).flatMap(({ beliefs }) => (beliefs ?? []).filter((d) => d.mine === false).map(({ pattern, thought }) => ({ pattern, thought })));

/** The entries and answers behind the AI's words are all still there, and still to be shared. */
export const usable = (answer: { read?: string[] } | null | undefined, checks: Check[], profiles: Profile[] = []): boolean =>
  !!answer?.read?.every(
    (id) => checks.some((c) => c.id === id && !staysHere(c)) || profiles.some((p) => p.id === id && p.interview?.some((a) => a.answer && !a.kept)),
  );

/** What stands under a pattern: his own word first, then the AI's, his plan's and the playbook's. Null after "Not me". */
export function driveFor(
  { pattern }: Pick<Driver, "pattern">,
  { profiles, checks, sprint }: { profiles: Profile[]; checks: Check[]; sprint: RecordOf<"sprints"> | null },
  sunday: LocalDate,
): Drive | null {
  const his = decided(profiles).get(pattern);
  if (his?.mine) {
    const { on: _, ...drive } = his;
    return drive;
  }
  if (his && his.on >= sunday) {
    if (his.mine === false) return null;
    const { on: _, ...drive } = his;
    if (drive.thought) return drive;
  }
  const no = refused(profiles).filter((r) => r.pattern === pattern);
  const fits = (d: { thought?: string } | undefined) => !!d?.thought?.trim() && !no.some((r) => sameThought(r.thought, d.thought!));

  const found = newestFirst(profiles)
    .filter((p) => usable(p.week, checks, profiles))
    .flatMap((p) => p.beliefs ?? [])
    .find((d) => d.pattern === pattern && d.mine === undefined && fits(d));
  if (found) return found;
  const place = sprint?.feeling_shifts?.findIndex((s) => s.from === pattern) ?? -1;
  const { belief } = PLAYBOOK[pattern];
  const own = [sprint?.belief_shifts?.[place], belief]
    .map((b) => ({ pattern, trigger: null, thought: b?.from ?? "", does: null, truer: b?.to ?? "", origin: null }))
    .find(fits);
  return own ?? null;
}

/** His answer to one of them. Null takes back what he said, also in an earlier week. Undefined: he has not said anything. */
export function decide(beliefs: Drive[], { mine: _, ...drive }: Drive, mine?: boolean | null): Drive[] {
  return [...beliefs.filter((d) => d.pattern !== drive.pattern), { ...drive, ...(mine !== undefined && { mine }) }];
}
/** New words from the AI. What he has decided stays. */
export function merged(beliefs: Drive[], fresh: Drive[]): Drive[] {
  const his = beliefs.filter((d) => d.mine !== undefined);
  return [...his, ...fresh.filter((d) => !his.some((h) => h.pattern === d.pattern))];
}

/** Short, and enough to see that the words have changed. */
function checksum(text: string): string {
  let sum = 2_166_136_261;
  for (const char of text) sum = Math.imul(sum ^ char.codePointAt(0)!, 16_777_619);
  return (sum >>> 0).toString(36);
}
const SHORTEST = 3;

/** Where these words stand in what he wrote, or null: apart from spaces, capitals and quote marks they must be the same. */
export function originOf(words: string, { table, id, text }: { table: Origin["table"]; id: string; text: string }): Origin | null {
  const wanted = words.trim();
  if ([...wanted].length < SHORTEST) return null;
  const pattern = wanted
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/['’‘]/g, "['’‘]")
    .replace(/["“”]/g, '["“”]')
    .replace(/\s+/g, "\\s+");
  const at = new RegExp(pattern, "iu").exec(text);
  return at && { table, id, from: at.index, to: at.index + at[0].length, check: checksum(at[0]) };
}

/** The words that stand there, or null once they have changed. */
export function wordsAt({ from, to, check }: Origin, text: string | null | undefined): string | null {
  const words = text?.slice(from, to);
  return words && checksum(words) === check ? words : null;
}

export function quoteOf(origin: Origin | null, checks: Check[], profiles: Profile[]): string | null {
  if (!origin) return null;
  const text =
    origin.table === "mood_checks"
      ? checks.find((c) => c.id === origin.id && !c.is_private)?.note
      : profiles.find((p) => p.id === origin.id)?.interview?.at(-1)?.answer;
  return wordsAt(origin, text)?.replace(/\s+/g, " ") ?? null;
}

/** The AI's reasons in the app's own shape, each quote found again in the text it names. */
export const asDrives = (
  found: FoundDrive[],
  texts: Record<"line" | "answer", { id: string; text: string }[]>,
): Drive[] =>
  found.map(({ origin, ...drive }) => {
    const source = origin && texts[origin.from][origin.n - 1];
    const table = origin?.from === "answer" ? "profiles" : "mood_checks";
    return { ...drive, origin: source ? originOf(origin.words, { table, ...source }) : null };
  });

/** The first two weeks against the last two, from day 30 on. */
export function thenAndNow(
  situations: Situation[],
  timeZone: string,
  sunday: LocalDate,
  /** The first day to look at. Without it, the first hard moment he closed. */
  since?: LocalDate,
): { hours: [number, number] | null; same: [[number, number], [number, number]] | null } | null {
  const closed = situations.filter(isClosed);
  const first = since ?? closed.map((s) => s.local_date).sort()[0];
  if (!first || sunday < addDays(first, DAYS - 1)) return null;
  const between = (from: LocalDate) => situations.filter((s) => !s.is_private && s.local_date >= from && s.local_date <= addDays(from, 13));
  const sides = [between(first), between(addDays(sunday, -13))];
  const [before, now] = sides.map((side) => middle(side.filter(isClosed).map(hoursOf)));
  const [then, lately] = sides.map((side) => {
    const said = side.filter((s) => s.choice === "say");
    return said.length < LEAST ? null : ([said.filter((s) => sameDay(s, timeZone)).length, said.length] as [number, number]);
  });
  const hours = before === null || now === null ? null : ([before, now] as [number, number]);
  const same = then && lately ? ([then, lately] as [[number, number], [number, number]]) : null;
  return hours || same ? { hours, same } : null;
}

const QUESTIONS = [
  "When did you first feel this?",
  "Whose voice does that thought sound like?",
  "What are you afraid would happen if you said it?",
  "What would you tell a friend who felt this?",
];
/** The AI's, or one of four in turn. */
export const weekQuestion = (sunday: LocalDate, fromAi: string | null | undefined): string =>
  fromAi || QUESTIONS[Math.floor(Date.parse(sunday) / (7 * 24 * HOUR_MS)) % QUESTIONS.length];
