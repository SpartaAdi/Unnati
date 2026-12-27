/** A page from his journal. An entry like any other, but with a day only: `created_at` is when he pasted it. */
import { addDays, dateLabel, eveningDate, type LocalDate } from "../day";
import type { RecordOf } from "../records";

type Check = RecordOf<"mood_checks">;

export const isPage = ({ source }: Pick<Check, "source">): boolean => source === "journal";

/** For whatever asks at what time of day something was. */
export const timed = <T extends Pick<Check, "source">>(checks: T[]): T[] => checks.filter((c) => !isPage(c));

/** By the day it is about, then by the moment it was saved. */
export const latestFirst = (a: Pick<Check, "local_date" | "created_at">, b: Pick<Check, "local_date" | "created_at">): number =>
  b.local_date.localeCompare(a.local_date) || Date.parse(b.created_at) - Date.parse(a.created_at);

/** From before yesterday. That moment is over: no reply to it, and nothing stays open. */
export const isOldPage = (entry: Pick<Check, "source" | "local_date">, now: Date, timeZone: string): boolean =>
  isPage(entry) && entry.local_date < addDays(eveningDate(now, timeZone), -1);

/** The entry that has exactly these words, so that a page never comes in twice. */
export const already = (checks: Check[], text: string): Check | undefined => {
  const words = text.trim();
  return words ? checks.find((c) => c.note?.trim() === words) : undefined;
};

/** "Friday 18 December", and the year when it is not this one. */
export const pageDay = (date: LocalDate, today: LocalDate): string => {
  const year = date.slice(0, 4);
  return year === today.slice(0, 4) ? dateLabel(date) : `${dateLabel(date)} ${year}`;
};
