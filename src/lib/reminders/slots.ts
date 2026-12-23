import { clockLabel } from "../day.ts";

/** Three check-ins and the evening, in minutes since midnight. Today and the reminders share them. */
export type Times = [first: number, second: number, third: number, evening: number];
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
  if (times.some(Number.isNaN)) return "Fill in all four times.";
  if (times.some((t) => t < EARLIEST || t > LATEST)) return "Choose times between 5 am and 11:45 pm.";
  if (times.some((t, i) => i > 0 && t - times[i - 1] < APART)) return "Keep them in order, at least an hour apart.";
  return null;
}

/** What he saved, or the usual times if that can't be used. */
export function slotTimes(saved: string[] | null | undefined): Times {
  if (saved?.length !== DEFAULT_TIMES.length) return DEFAULT_TIMES;
  const times = saved.map(fromClock) as Times;
  return timesProblem(times) ? DEFAULT_TIMES : times;
}

/** "How has it been since 2:30?" */
export function checkQuestion(times: Times, slot: 0 | 1 | 2): string {
  if (slot === 0) return "How is it going so far?";
  return `How has it been since ${clockLabel(times[slot - 1]).split(" ")[0]}?`;
}
