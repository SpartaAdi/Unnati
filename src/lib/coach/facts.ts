/** His profile, line by line: which parts it has, which lines stand, and where each one comes from. */
import type { LocalDate } from "../day";
import type { RecordOf } from "../records";
import { type Origin, originOf, sameThought, wordsAt } from "./origin";
import { soundsUnsafe } from "./safety";

type Fact = RecordOf<"facts">;

/** `most`: so many lines at once. More than that nobody reads. */
export const PARTS = {
  short: { title: "In short", most: 3 },
  drives: { title: "What drives me", most: 4 },
  people: { title: "My people", most: 6 },
  now: { title: "My life now", most: 4 },
  strengths: { title: "Strengths", most: 4 },
  going: { title: "Where I'm going", most: 4 },
  helps: { title: "What helps me", most: 4 },
  talk: { title: "How to talk to me", most: 4 },
} as const;
export type Part = keyof typeof PARTS;
export const PART_KEYS = Object.keys(PARTS) as Part[];
export const isPart = (value: unknown): value is Part => PART_KEYS.includes(value as Part);
/** What belongs to a thought that drives him. */
export interface More {
  trigger: string | null;
  does: string | null;
  truer: string;
}

/** A line as the AI gives it. `n` counts from 1 within its list, and `words` are copied from there. */
export interface FoundFact {
  part: Part;
  line: string;
  more: More | null;
  from: { in: "about" | "told" | "entry"; n: number; words: string }[];
}
export type NewFact = { part: Part; line: string; more: More | null; sources: Origin[] };
/** A text of his, and where it is saved. */
export type Text = Pick<Origin, "table" | "id"> & { text: string };
/** What goes along with a request. Not sure: he has not said yet whether it is true. */
export interface KnownLine {
  part: Part;
  line: string;
  sure: boolean;
  more?: More;
}

/** With more in one part, new ones wait until he has tidied up. */
const FULL = 12;
const stands = (f: Fact) => f.mine !== false && !f.until && !!f.line && isPart(f.part);
const byAge = (a: Fact, b: Fact) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.id.localeCompare(b.id);

/** Every part: what is true now, the newest last, and what was true before, the newest first. */
export function linesOf(facts: Fact[]): Record<Part, { now: Fact[]; before: Fact[] }> {
  const all = [...facts].sort(byAge);
  return Object.fromEntries(
    PART_KEYS.map((part) => {
      const mine = all.filter((f) => f.part === part);
      const before = mine.filter((f) => f.until && f.mine !== false && f.line).sort((a, b) => b.until!.localeCompare(a.until!));
      return [part, { now: mine.filter(stands), before }];
    }),
  ) as Record<Part, { now: Fact[]; before: Fact[] }>;
}
/** He has not said anything about them yet. */
export const newOnes = (facts: Fact[]): Fact[] => facts.filter((f) => stands(f) && f.mine === null);

/** Where these words stand in a text of his, or null. */
export const sourceOf = (words: string, text: Text): Origin | null => originOf(words, text);

/** The AI's lines in the app's own shape. Each quote is looked up again: no source, no line. */
export function asFacts(found: FoundFact[], texts: Record<FoundFact["from"][number]["in"], Text[]>, had: Fact[], refused: string[] = [], closing: string[] = []): { lines: NewFact[]; lost: number } {
  const good: NewFact[] = [];
  let lost = 0;
  const said = [...had.map((f) => f.line ?? ""), ...refused];
  for (const { part, line, more, from } of found) {
    if (said.some((s) => sameThought(s, line))) continue;
    const there = had.filter((f) => f.part === part);
    // He reads the summary once. On Sunday a new line can take the place of one that may be over.
    const over = there.filter((f) => closing.includes(f.id)).length;
    if (part === "short" && there.length && good.filter((g) => g.part === part).length >= over) continue;
    const sources = from.flatMap(({ in: place, n, words }) => {
      const text = texts[place]?.[n - 1];
      const origin = text && sourceOf(words, text);
      return origin ? [origin] : [];
    });
    if (!sources.length) {
      lost++;
      continue;
    }
    const room = Math.min(PARTS[part].most, FULL - there.filter(stands).length);
    if (good.filter((g) => g.part === part).length >= room) continue;
    good.push({ part, line, more: part === "drives" ? more : null, sources });
    said.push(line);
  }
  return { lines: good, lost };
}

/** The server takes no more. */
const MOST_SENT = 200;
/**
 * What stands, for a request. A line that rests only on something that stays here is his alone, and what drives
 * him waits for his "That's me". What he wrote himself has no source and always goes.
 */
export const sendable = (facts: Fact[], may: (origin: Origin) => boolean): (KnownLine & { id: string })[] =>
  PART_KEYS.flatMap((part) => linesOf(facts)[part].now)
    .filter((f) => f.part !== "drives" || f.mine)
    .filter((f) => !f.sources?.length || f.sources.some(may))
    .filter((f) => !soundsUnsafe(f.line!))
    .map((f) => ({ id: f.id, part: f.part!, line: f.line!, sure: !!f.mine, ...(f.more && { more: f.more }) }))
    .slice(0, MOST_SENT);

const MOST_REFUSED = 20;
/** Never to be said again, the newest first. */
export const notMe = (facts: Fact[], may: (origin: Origin) => boolean): string[] =>
  facts
    .filter((f) => f.mine === false && f.line?.trim() && (!f.sources?.length || f.sources.some(may)) && !soundsUnsafe(f.line))
    .sort((a, b) => byAge(b, a))
    .slice(0, MOST_REFUSED)
    .map((f) => f.line!);

const LONGEST_SENTENCE = 300;
const ENDS = ".!?।\n";
/** The sentence he said it in, and the day. Null once it is gone, private or changed. No day: from the text about himself. */
export function saidIn(
  origin: Origin,
  { checks, talk, settings }: { checks: RecordOf<"mood_checks">[]; talk: RecordOf<"talk">[]; settings: RecordOf<"app_settings"> | undefined },
): { words: string; day: LocalDate | null } | null {
  const entry = origin.table === "mood_checks" ? checks.find((c) => c.id === origin.id && !c.is_private) : undefined;
  const answer = origin.table === "talk" ? talk.find((t) => t.id === origin.id) : undefined;
  const text = origin.table === "app_settings" ? settings?.memory : (entry?.note ?? answer?.answer);
  const words = wordsAt(origin, text);
  if (!words) return null;
  // One step at a time, and never further than a sentence is shown.
  let [from, to] = [origin.from, origin.to];
  while (from > 0 && origin.to - from <= LONGEST_SENTENCE && !ENDS.includes(text![from - 1])) from--;
  while (to < text!.length && to - origin.from <= LONGEST_SENTENCE && !ENDS.includes(text![to - 1])) to++;
  const sentence = text!.slice(from, to).trim();
  return {
    words: sentence.length > LONGEST_SENTENCE ? words.replace(/\s+/g, " ") : sentence,
    day: entry?.local_date ?? answer?.local_date ?? null,
  };
}

/** After he edited a text: the lines whose quotes stand somewhere else now, with their new places. */
export function reanchor(facts: Fact[], where: Pick<Origin, "table" | "id">, before: string, after: string): Pick<Fact, "id" | "sources">[] {
  return facts.flatMap(({ id, sources }) => {
    const moved = (sources ?? []).map((s) => {
      if (s.table !== where.table || s.id !== where.id) return s;
      const words = wordsAt(s, before);
      return (words && !wordsAt(s, after) && sourceOf(words, { ...where, text: after })) || s;
    });
    return moved.some((s, i) => s !== sources![i]) ? [{ id, sources: moved }] : [];
  });
}

/** Lines that rest only on what is deleted. A source that is merely not here yet is on its way: a delete is final. */
export const orphans = (facts: Fact[], isGone: (origin: Origin) => boolean): string[] =>
  facts.filter((f) => f.sources?.length && f.sources.every(isGone)).map((f) => f.id);
