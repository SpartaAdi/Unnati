/** What keeps coming up, and how he meets it now next to the beginning. Counted each time, never saved. */
import { addDays, type LocalDate, localDate, type Part, partOfDay } from "../day";
import type { RecordOf } from "../records";
import { latestFirst, timed } from "./journal";
import { isPattern, type Pattern, type Place } from "./playbook";
import { moments } from "./tally";

type Check = RecordOf<"mood_checks">;
type Situation = RecordOf<"situations">;

export interface ComesUp {
  pattern: Pattern;
  times: number;
  /** Where and when more than half of them happen. */
  place: Place | null;
  part: Part | null;
  /** The middle one, from written to closed. */
  hours: number | null;
  /** Ids, the newest first. */
  entries: string[];
  /** Said the same day, and met more calmly. */
  proof: { said: string[]; calm: string[] };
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
export function comesUp(
  { checks, situations, timeZone }: { checks: Check[]; situations: Situation[]; timeZone: string },
  today: LocalDate,
): ComesUp[] {
  const from = addDays(today, 1 - DAYS);
  const found = new Map<Pattern, Check[]>();
  for (const c of moments(checks)) {
    const pattern = c.review?.pattern;
    if (c.is_private || !isPattern(pattern) || c.local_date < from || c.local_date > today) continue;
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
    .map(({ days: _, ...one }) => one);
}

/** The first two weeks against the last two, from day 30 on. */
export function thenAndNow(
  situations: Situation[],
  timeZone: string,
  today: LocalDate,
  /** The first day to look at. Without it, the first hard moment he closed. */
  since?: LocalDate,
): { hours: [number, number] | null; same: [[number, number], [number, number]] | null } | null {
  const closed = situations.filter(isClosed);
  const first = since ?? closed.map((s) => s.local_date).sort()[0];
  if (!first || today < addDays(first, DAYS - 1)) return null;
  const between = (from: LocalDate) => situations.filter((s) => !s.is_private && s.local_date >= from && s.local_date <= addDays(from, 13));
  const sides = [between(first), between(addDays(today, -13))];
  const [before, now] = sides.map((side) => middle(side.filter(isClosed).map(hoursOf)));
  const [then, lately] = sides.map((side) => {
    const said = side.filter((s) => s.choice === "say");
    return said.length < LEAST ? null : ([said.filter((s) => sameDay(s, timeZone)).length, said.length] as [number, number]);
  });
  const hours = before === null || now === null ? null : ([before, now] as [number, number]);
  const same = then && lately ? ([then, lately] as [[number, number], [number, number]]) : null;
  return hours || same ? { hours, same } : null;
}
