import { isPractice, type Practice, PRACTICES } from "../coach/practice-lines.ts";
import type { LocalDate } from "../day.ts";
import { checkQuestion, EVENING_SLOT, type Slot, type Times } from "./slots.ts";

/**
 * What the worker (public/sw.js) shows. An ordinary push message, and not Declarative Web Push on purpose:
 * with that, a tap in Safari loads the page without asking the worker, and closes the box he is writing in.
 */
export interface PushMessage {
  title: string;
  body: string;
  /** Where a tap goes. */
  open: "/pulse" | "/today";
  /**
   * It stays on the screen until he touches it. Only a repeat does: for this kind Chrome on a Mac needs a second
   * permission, and without it nothing shows at all. The first one must not depend on that.
   */
  stay?: true;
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

/** Anyone can see a lock screen, so there is never a feeling or a word of his in here. */
export function reminderMessage(slot: Slot, times: Times, practice: Todays | null, attempt = 0): PushMessage {
  return { ...first(slot, times, practice), ...(attempt > 0 && { stay: true }) };
}

function first(slot: Slot, times: Times, practice: Todays | null): PushMessage {
  if (slot === EVENING_SLOT) return { title: "Close the day", body: "A few minutes, then rest.", open: "/today" };
  if (practice && !practice.done && slot !== 1) {
    const line = PRACTICES[practice.key];
    return slot === 0
      ? { title: "Mood Check", body: `Today's practice: ${line[0].toLowerCase()}${line.slice(1)}`, open: "/pulse" }
      : { title: "Mood Check", body: "Did you get to today's practice?", open: "/today" };
  }
  return { title: "Mood Check", body: checkQuestion(times, slot as 0 | 1 | 2), open: "/pulse" };
}

export const testMessage: PushMessage = { title: "Reminders are on", body: "This is how they look.", open: "/today" };
