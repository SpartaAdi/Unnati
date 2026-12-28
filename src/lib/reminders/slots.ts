import { addDays, dateLabel, localDate, timeLabel } from "../day.ts";

/**
 * Up to three check-ins and the evening, in minutes since midnight. Today and the reminders share them.
 * null is a check-in he removed. The others keep their places, because the log of what was sent goes by the place.
 */
export type Times = [first: number | null, second: number | null, third: number | null, evening: number];
export type Slot = 0 | 1 | 2 | 3;
export const EVENING_SLOT = 3;
export const DEFAULT_TIMES: Times = [10 * 60, 14 * 60, 18 * 60, 21 * 60];
/** Something written this long before a check-in counts as that check-in. */
export const EARLY = 90;

const EARLIEST = 5 * 60;
const LATEST = 23 * 60 + 45;
const APART = 60;

/** "09:30" becomes 570. Anything else is not a number. */
export function fromClock(text: string): number {
  const found = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(text);
  return found ? Number(found[1]) * 60 + Number(found[2]) : NaN;
}

export function toClock(minutes: number): string {
  return [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, "0")).join(":");
}

export function timesProblem(times: Times): string | null {
  const kept = times.filter((t) => t !== null);
  if (kept.some(Number.isNaN)) return "Fill in every time.";
  if (kept.some((t) => t < EARLIEST || t > LATEST)) return "Choose times between 5 am and 11:45 pm.";
  if (kept.some((t, i) => i > 0 && t - kept[i - 1] < APART)) return "Keep them in order, at least an hour apart.";
  return null;
}

/** What he saved, or the usual times if that can't be used. */
export function slotTimes(saved: string[] | null | undefined): Times {
  if (saved?.length !== DEFAULT_TIMES.length) return DEFAULT_TIMES;
  const times = saved.map((text, slot) => (text === "" && slot !== EVENING_SLOT ? null : fromClock(text))) as Times;
  return timesProblem(times) ? DEFAULT_TIMES : times;
}

/** As they are saved. A check-in he removed is an empty text. */
export const savedTimes = (times: Times): string[] => times.map((t) => (t === null ? "" : toClock(t)));

/** With one check-in back: at its usual time, or in the middle where that is taken. null when there is no room. */
export function withOneMore(times: Times): Times | null {
  for (const slot of [0, 1, 2] as const) {
    if (times[slot] !== null) continue;
    const before = times.slice(0, slot).findLast((t) => t !== null);
    const from = before == null ? EARLIEST : before + APART;
    const to = times.slice(slot + 1).find((t) => t !== null)! - APART;
    if (from > to) continue;
    const usual = DEFAULT_TIMES[slot]!;
    const middle = Math.round((from + to) / 2 / 15) * 15;
    return times.with(slot, usual >= from && usual <= to ? usual : Math.min(to, Math.max(from, middle))) as Times;
  }
  return null;
}

/** After more days than this, a date on his lock screen would only say how long he has been away. */
const RECENT_DAYS = 3;

/** "How have you been since 9:10 pm yesterday?" He asked for it. Only the time of his last entry, never what it says. */
export function sinceQuestion(last: Date | null, now: Date, timeZone: string): string {
  if (!last) return "How is it going so far?";
  const [day, today] = [localDate(last, timeZone), localDate(now, timeZone)];
  if (day < addDays(today, -RECENT_DAYS)) return "How have you been lately?";
  const when = day >= today ? "today" : day === addDays(today, -1) ? "yesterday" : `on ${dateLabel(day)}`;
  return `How have you been since ${timeLabel(last, timeZone)} ${when}?`;
}
