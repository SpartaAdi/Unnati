import { type LocalDate, localDate, localMinutes } from "../day.ts";
import { EARLY, EVENING_SLOT, type Slot, type Times } from "./slots.ts";

/** One reminder: which day, which of the four, and whether it is the first or a repeat. */
export interface Due {
  date: LocalDate;
  slot: Slot;
  attempt: 0 | 1 | 2;
}

/** After this it is too late to be useful. */
const LATE = 30;
const MINUTE = 60_000;

export function dueReminder(p: {
  now: Date;
  timeZone: string;
  times: Times;
  repeat: { minutes: number; count: number } | null;
  lastWrote: Date | null;
  /** Days that already have an evening. */
  closed: LocalDate[];
}): Due | null {
  const date = localDate(p.now, p.timeZone);
  const minute = localMinutes(p.now, p.timeZone);
  for (const [slot, time] of p.times.entries()) {
    const late = minute - time;
    // The latest one that has started counts, so an outage never brings two at once.
    let attempt = p.repeat ? p.repeat.count : 0;
    while (attempt > 0 && late < attempt * p.repeat!.minutes) attempt--;
    const waited = late - attempt * (p.repeat?.minutes ?? 0);
    if (waited < 0 || waited >= LATE) continue;

    const slotAt = Math.floor(p.now.getTime() / MINUTE - late) * MINUTE;
    const needless =
      slot === EVENING_SLOT
        ? p.closed.includes(date)
        : p.lastWrote !== null && p.lastWrote.getTime() >= slotAt - EARLY * MINUTE;
    return needless ? null : { date, slot: slot as Slot, attempt: attempt as Due["attempt"] };
  }
  return null;
}
