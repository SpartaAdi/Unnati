import { addDays, type LocalDate } from "../day";
import type { RecordOf } from "../records";
import type { Pattern } from "./playbook";
import type { Practice } from "./practice-lines";

export * from "./practice-lines";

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
