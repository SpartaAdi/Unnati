/** A setup left halfway, on this device only. His answers are gone once the plan is made, or when the day ends. */
import type { PlanAnswer } from "../coach/asks";
import type { Pattern } from "../coach/playbook";
import type { Scores } from "../coach/sprint";
import type { LocalDate } from "../day";
import { clearDraft, draftNames } from "./drafts";

const KEY = "unnati:setup";
/** The text boxes of the setup name their unsaved text "setup:...". */
const BOXES = "setup:";

export interface SetupProgress {
  /** 0 the sliders, 1 to 3 the questions, 4 the patterns, 5 the plan. */
  page: number;
  scores: Scores;
  /** The scores the sliders began with. If they are not his newest any more, he has scored since. */
  began?: Scores;
  /** As they were asked, the first one included. */
  questions: string[];
  answers: string[];
  /** The yes that counted when he gave each answer, or null. An answer from before his yes is never sent. */
  since: (string | null)[];
  /** What he picked himself, when the plan was made without Gemini. */
  patterns: Pattern[] | null;
  plan: PlanAnswer | null;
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
  if (saved?.day !== day) return null;
  const { page, scores, began, questions, answers, since, patterns, plan } = saved;
  return { page, scores, ...(began && { began }), questions, answers, since, patterns, plan };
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
