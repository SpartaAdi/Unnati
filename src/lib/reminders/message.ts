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

/**
 * `since` is the question that Today asks, see `sinceQuestion`. On a Sunday evening it speaks of the week.
 * Anyone can see a lock screen, so there is never a feeling, a task, a level or a word of his in here. A repeat is
 * the same message: a closed browser gets only the newest one, and a banner that stays on the screen needs a second
 * permission in Chrome on a Mac, without which nothing shows at all.
 */
export function reminderMessage(slot: Slot, since: string, sunday = false): PushMessage {
  if (slot !== EVENING_SLOT) return { title: "Mood Check", body: since, open: "/pulse" };
  return sunday
    ? { title: "Your week", body: "Look back on it for ten minutes, or just close the day.", open: "/today" }
    : { title: "Close the day", body: "A few minutes, then rest.", open: "/today" };
}

export const testMessage: PushMessage = { title: "Reminders are on", body: "This is how they look.", open: "/today" };
