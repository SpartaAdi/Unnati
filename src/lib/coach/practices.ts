import { addDays, type LocalDate } from "../day";
import type { RecordOf } from "../records";
import type { Pattern } from "./playbook";

/**
 * Twelve small things to practise for a day. One of them can appear on a lock screen, so there is never a
 * feeling in them, and the database takes only these keys.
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

/** Which of them fit what comes up. */
export const FITS: Record<Pattern, Practice[]> = {
  unfair: ["ask_first", "same_day", "ten_minutes"],
  unheard: ["breaths", "ask_first", "soft_face"],
  off_plan: ["small_thing", "finish"],
  held_back: ["same_day", "fact_story"],
  replaying: ["fact_story", "walk", "quiet"],
  criticised: ["breaths", "soft_face", "ask_first"],
  not_enough: ["thank", "finish"],
  too_much: ["finish", "walk", "door"],
  tension: ["breaths", "soft_face", "door"],
  worried: ["quiet", "fact_story", "walk"],
};

const DAYS = 14;
type Card = Pick<RecordOf<"daily_cards">, "local_date" | "practice" | "practice_done">;

/** Of those that fit, the one he did least in the two weeks before. It never changes during its own day. */
export function practiceFor(pattern: Pattern | null, cards: Card[], today: LocalDate): Practice {
  if (!pattern) return "breaths";
  const done = (practice: Practice) =>
    cards.filter(
      (c) => c.practice === practice && c.practice_done && c.local_date < today && c.local_date >= addDays(today, -DAYS),
    ).length;
  return FITS[pattern].reduce((least, practice) => (done(practice) < done(least) ? practice : least));
}
