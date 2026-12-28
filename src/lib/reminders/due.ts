import { eveningDate, type LocalDate, localDate, localMinutes } from "../day.ts";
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
/** A Mac may sleep, or its browser may be closed. Then it comes later, up to this many minutes. */
const LONGEST = 180;
const MIDNIGHT = 24 * 60;

/** Close to midnight and after it, an evening still waits this long. */
const AT_NIGHT = 60;

/** How long Apple or Google keeps one for a device it can't reach: until the next one, or the end of the day. */
export function lastsSeconds(p: { now: Date; timeZone: string; times: Times; slot: Slot }): number {
  const minute = localMinutes(p.now, p.timeZone);
  const left = p.slot === EVENING_SLOT ? Math.max(AT_NIGHT, minute < p.times[p.slot] ? 0 : MIDNIGHT - minute) : p.times.slice(p.slot + 1).find((t) => t !== null)! - minute;
  return Math.min(LONGEST, left) * 60;
}

export function dueReminder(p: {
  now: Date;
  timeZone: string;
  times: Times;
  repeat: { minutes: number; count: number } | null;
  lastWrote: Date | null;
  /** Days that already have an evening. */
  closed: LocalDate[];
}): Due | null {
  const today = localDate(p.now, p.timeZone);
  const minute = localMinutes(p.now, p.timeZone);
  // Until 4 am, the evening before can still be closed, so a late one goes on asking.
  const before = eveningDate(p.now, p.timeZone);
  const all = [...p.times.map((time, slot) => ({ slot, time, date: today })), ...(before < today ? [{ slot: EVENING_SLOT, time: p.times[EVENING_SLOT] - MIDNIGHT, date: before }] : [])];
  for (const { slot, time, date } of all) {
    if (time === null) continue; // he removed it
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
