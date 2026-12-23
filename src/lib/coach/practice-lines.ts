/**
 * Twelve small things to practise for a day. One of them can appear on a lock screen, so there is never a
 * feeling in them, and the database takes only these keys. The reminder function reads this file too, so it
 * imports nothing.
 */
export const PRACTICES = {
  breaths: "Two slow breaths before you reply.",
  same_day: "Say one thing the same day.",
  ask_first: "Ask one question before you decide.",
  fact_story: "Write the fact and the story apart.",
  soft_face: "Soften your face when you listen.",
  ten_minutes: "Wait ten minutes before a hard message.",
  walk: "Walk for five minutes between meetings.",
  quiet: "Sit quietly for five minutes, no phone.",
  thank: "Thank one person today.",
  finish: "Finish one thing before the next.",
  small_thing: "Let one small thing go today.",
  door: "Leave work at the door for one hour.",
} as const;
export type Practice = keyof typeof PRACTICES;
export const PRACTICE_KEYS = Object.keys(PRACTICES) as Practice[];
export const isPractice = (value: unknown): value is Practice => PRACTICE_KEYS.includes(value as Practice);
