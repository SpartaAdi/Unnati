import type { Choice, Feeling, Pattern, Step } from "./playbook";
import type { Practice } from "./practices";

/** What Gemini says about a hard moment: what happened, the story around it, and one way out. */
export interface ToughReply {
  feeling: Feeling;
  under: string;
  fact: string;
  story: string;
  now: Step;
  way: Choice;
  /** What he could say, or do. */
  words: string;
  pattern: Pattern | null;
  /** "Not quite right." */
  missed?: true;
}
export interface GoodReply {
  worked: string;
  /** An old trigger, met calmly. */
  win: boolean;
}
export type Reply = ToughReply | GoodReply;

export interface EveningAnswer {
  focus: string;
  emotion: Feeling;
  how: string;
  practice: Practice;
  note: string;
}
export interface WeekAnswer {
  noticed: string;
  worked: string;
  change: { pattern: Pattern; how: string } | null;
}
/** The ids of the entries an answer was made from. Once one of them is gone, so is the answer. */
export interface Read {
  read: string[];
}
