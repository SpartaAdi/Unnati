import type { Part } from "@/lib/day";
import type { Place } from "@/lib/coach/playbook";

export const times = (n: number) => (n === 1 ? "Once" : `${n} times`);

/** "40 minutes", "5 hours", "3 days". */
export function long(hours: number): string {
  const [n, unit] =
    hours < 1 ? [Math.max(1, Math.round(hours * 60)), "minute"] : hours < 48 ? [Math.round(hours), "hour"] : [Math.round(hours / 24), "day"];
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}

/** "Mostly at work, in the afternoon", or nothing. */
export function whereAndWhen(place: Place | null, part: Part | null): string {
  const said = [place && `at ${place}`, part && (part === "night" ? "at night" : `in the ${part}`)].filter(Boolean).join(", ");
  return said && `Mostly ${said}`;
}
