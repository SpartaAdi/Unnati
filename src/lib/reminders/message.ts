import { isPractice, type Practice, PRACTICES } from "../coach/practice-lines.ts";
import type { LocalDate } from "../day.ts";
import { EVENING_SLOT, type Slot } from "./slots.ts";

/**
 * What the worker (public/sw.js) shows. An ordinary push message, and not Declarative Web Push on purpose:
 * with that, a tap in Safari loads the page without asking the worker, and closes the box he is writing in.
 */
export interface PushMessage {
  title: string;
  body: string;
  /** Where a tap goes. */
  open: "/pulse" | "/today";
}

interface Todays {
  key: Practice;
  done: boolean;
}
/** The practice of that day, from what the database knows about the latest days. */
export function practiceOn(
  date: LocalDate,
  practices: { date: LocalDate; practice: string; done: boolean }[] | undefined,
): Todays | null {
  const found = practices?.find((p) => p.date === date);
  return found && isPractice(found.practice) ? { key: found.practice, done: found.done } : null;
}

/**
 * `since` is the question that Today asks, see `sinceQuestion`. The practice stands on a line of its own below it.
 * Anyone can see a lock screen, so there is never a feeling or a word of his in here. A repeat is the same message:
 * a closed browser gets only the newest one, and a banner that stays on the screen needs a second permission in
 * Chrome on a Mac, without which nothing shows at all.
 */
export function reminderMessage(slot: Slot, practice: Todays | null, since: string): PushMessage {
  if (slot === EVENING_SLOT) return { title: "Close the day", body: "A few minutes, then rest.", open: "/today" };
  if (practice && !practice.done && slot !== 1) {
    const line = PRACTICES[practice.key];
    return slot === 0
      ? { title: "Mood Check", body: `${since}\nToday's practice: ${line[0].toLowerCase()}${line.slice(1)}`, open: "/pulse" }
      : { title: "Mood Check", body: `${since}\nDid you get to today's practice?`, open: "/today" };
  }
  return { title: "Mood Check", body: since, open: "/pulse" };
}

export const testMessage: PushMessage = { title: "Reminders are on", body: "This is how they look.", open: "/today" };
