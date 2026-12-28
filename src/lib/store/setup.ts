/** A setup left halfway, on this device only. It is gone once the plan is made, or when the day ends. */
import type { Ability } from "../coach/abilities";
import type { MonthAnswer } from "../coach/asks";
import type { Pattern } from "../coach/playbook";
import type { FirstLevels, Scores } from "../coach/sprint";
import type { Trait } from "../coach/traits";
import type { LocalDate } from "../day";
import { clearDraft, draftNames } from "./drafts";

const KEY = "unnati:setup";
/** The text boxes of the setup name their unsaved text "setup:...". */
const BOXES = "setup:";

export interface SetupProgress {
  page: "areas" | "patterns" | "levels" | "plan";
  scores: Scores;
  /** The scores the sliders began with. If they are not his newest any more, he has scored since. */
  began: Scores;
  /** What he picked himself, when the plan was made without an AI. */
  patterns: Pattern[] | null;
  /** Its abilities are the ones he keeps. */
  plan: MonthAnswer | null;
  /** Where he stands with each of them. One is missing until he has said so. */
  levels: FirstLevels;
  focus: Ability[];
  goals: Trait[];
}
type Saved = SetupProgress & { day: LocalDate };

const load = (): Saved | null => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null") as Saved | null;
  } catch {
    return null;
  }
};

/** `day` ends at 4 am, like every evening. */
export function readSetup(day: LocalDate): SetupProgress | null {
  const saved = load();
  // One from before 28 December 2026 knows no levels.
  if (saved?.day !== day || !saved.levels || !saved.focus) return null;
  const { page, scores, began, patterns, plan, levels, focus, goals } = saved;
  return { page, scores, began, patterns, plan, levels, focus, goals };
}

export function writeSetup(day: LocalDate, progress: SetupProgress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ day, ...progress }));
  } catch {
    // No storage: he can still finish it in one go.
  }
}

export function clearSetup(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was stored either.
  }
  for (const name of draftNames()) if (name.startsWith(BOXES)) clearDraft(name);
}

export function tidySetup(day: LocalDate): void {
  const saved = load();
  if (saved && saved.day !== day) clearSetup();
}
