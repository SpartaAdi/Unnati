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
}

/** Anyone can see a lock screen, so there is never a feeling or a word of his in here. */
export function reminderMessage(slot: Slot, times: Times): PushMessage {
  if (slot === EVENING_SLOT) return { title: "Close the day", body: "A few minutes, then rest.", open: "/today" };
  return { title: "Mood Check", body: checkQuestion(times, slot as 0 | 1 | 2), open: "/pulse" };
}

export const testMessage: PushMessage = { title: "Reminders are on", body: "This is how they look.", open: "/today" };
