import { checkQuestion, EVENING_SLOT, type Slot, type Times } from "./slots.ts";

/**
 * A Declarative Web Push message: iPhone and Safari can show it without the app's worker.
 * `mutable` lets the worker, when it is awake, clear the older banner first.
 */
export interface PushMessage {
  web_push: 8030;
  notification: { title: string; body: string; lang: "en"; tag: "unnati"; navigate: string; mutable: true };
}

/** Anyone can see a lock screen, so there is never a feeling or a word of his in here. */
const message = (title: string, body: string, navigate: string): PushMessage => ({
  web_push: 8030,
  notification: { title, body, lang: "en", tag: "unnati", navigate, mutable: true },
});

export function reminderMessage(slot: Slot, times: Times, origin: string): PushMessage {
  if (slot === EVENING_SLOT) return message("Close the day", "A few minutes, then rest.", `${origin}/today`);
  return message("Mood Check", checkQuestion(times, slot as 0 | 1 | 2), `${origin}/pulse`);
}

export function testMessage(origin: string): PushMessage {
  return message("Reminders are on", "This is how they look.", `${origin}/today`);
}
