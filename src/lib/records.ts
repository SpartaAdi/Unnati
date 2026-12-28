/** The shape of everything that is saved. Matches supabase/migrations. */
import type { EveningAnswer, Read, Reply, ReviewAnswer } from "./coach/asks";
import type { Activity, Todo } from "./coach/activities";
import type { Pattern, Place, Step } from "./coach/playbook";
import type { Ability, Level } from "./coach/abilities";
import type { Origin } from "./coach/origin";
import type { More, Part } from "./coach/facts";
import type { Practice } from "./coach/practice-lines";
import type { TaskSaid } from "./coach/task";
import type { Trait } from "./coach/traits";
import type { LocalDate } from "./day";

export type Pillar = "health" | "relationships" | "career" | "money";
type Time = string;
export type Ai = "claude" | "gemini";

export interface Base {
  id: string;
  local_date: LocalDate;
  created_at: Time;
  updated_at: Time;
  deleted_at: Time | null;
}

interface Content {
  app_settings: {
    time_zone: string;
    /** Four places, "HH:MM": three check-ins, then the evening. Empty is a check-in he removed. */
    slot_times: string[];
    repeat_minutes: 5 | 10 | 15;
    repeat_count: 1 | 2;
    unlock_all: boolean;
    onboarded_at: Time;
    /** What he told the AI about himself. It goes along with every request. */
    memory: string;
    /** Whether an AI may read what he writes. Empty after an answer means no: "Nobody". The older app reads it too. */
    gemini_since: Time;
    /** When he last chose who answers. */
    gemini_answered_at: Time;
    /** Only the older app hides names. */
    hidden_names: string[];
    /** Who answers. `instead` is for a while: he chose it, or Claude's credit was used up. From `until` on it is over. */
    ai: { who?: Ai; instead?: { who: Ai | "nobody"; until: LocalDate; why: "chosen" | "empty" } | null };
    /** Claude's monthly credit in dollars, and the day it renews. `said` corrects the count of one cycle. */
    credit: { amount: number; day: number; said?: { from: LocalDate; micros: number } };
    /** Notices he has closed. */
    closed: string[];
    /** The abilities he works on. `level` is where he began or what he set himself, and only proof from `since` on counts. */
    abilities: Partial<Record<Ability, { level: Level; since: LocalDate }>>;
  };
  profiles: {
    version: number;
    /** 0 to 10, as he sees it. `days` is one fact beside it, for the area of his plan: on how many of the last 7 days. Null: taken back. */
    pillar_scores: Record<Pillar, number> & { days?: Partial<Record<Pillar, number | null>> };
    /** Only rows from before 28 December 2026. The questions of a Sunday are in `talk`. */
    interview: object[];
    strengths: string[];
    patterns: string[];
    /** Only rows from before 28 December 2026. What drives him is in `facts`. */
    beliefs: object[];
    blind_spots: string[];
    summary: string;
    /** The end of the Sunday review, on that Sunday. `read` is there once the AI has answered, and empty when that answer had to go. */
    week: Partial<Pick<ReviewAnswer, "noticed" | "worked" | "change"> & Read> & {
      /** Lines of his profile that may be over. He decides each one. */
      closed?: string[];
      /** "Then and now": two places in his own texts. */
      pair?: { then: Origin; now: Origin } | null;
      /** He has seen it to the end, or had enough. */
      done?: boolean;
      /** The change is in his plan. */
      used?: boolean;
      /** Whether the reminder should move. */
      moved?: boolean;
    };
  };
  sprints: {
    number: number;
    pillar: Pillar;
    result: string;
    /**
     * One per ability in focus: `from` is the ability, `pattern` what brings it up, `how` his plan for next time,
     * `activity` what does him good after it. Plans from before 28 December 2026 have the pattern in `from`.
     */
    feeling_shifts: ({ from: string; to: string; how: string; pattern?: Pattern | null } & Partial<Todo>)[];
    belief_shifts: { from: string; to: string }[];
    /** The first task and its small version. */
    daily_actions: string[];
    starts_on: LocalDate;
    ends_on: LocalDate;
    status: "active" | "archived";
    /** Up to two sides of his personality that this plan works on. */
    goals: Trait[];
  };
  mood_checks: {
    side: "good" | "tough";
    emotion: string;
    note: string;
    /**
     * activity: what he wrote to feel better, about something that is an entry already. journal: a page from his
     * journal, on the day he wrote it.
     */
    source: "check" | "evening" | "activity" | "journal";
    /** What the entry was about, worked out on the device, and whether a 30-second step helped. */
    review: {
      pattern: Pattern | null;
      place: Place | null;
      strength: 1 | 2 | 3;
      step: Step | null;
      lighter: boolean | null;
      /** He said himself what it was about, or that it was none of these. */
      told?: boolean;
      /** How it was before he switched it between good and tough. Switching back brings it back. */
      other?: { pattern: Pattern | null; told?: boolean; emotion: string | null };
      /** What the AI said about these words. */
      reply?: Reply;
      /** The one question that the reply asked back, and his answer. It belongs to this entry. */
      back?: { question: string; answer: string };
      /** "Keep this one here": never sent. */
      kept?: boolean;
      /** yes: the AI saw danger. no: he said it is not. Either way it is never sent again. */
      danger?: "yes" | "no";
      /**
       * Hard words he wrote as an answer: the id of that row in `talk`, or "about" for the open page. Gone once
       * he says that it is now.
       */
      talk?: string;
    };
    is_private: boolean;
  };
  situations: {
    mood_check_id: string;
    note: string;
    fact: string;
    story: string;
    ownership: "mine" | "partly" | "not_mine";
    choice: "say" | "do" | "let_go";
    words: string;
    due_on: LocalDate;
    status: "open" | "closed";
    outcome: string;
    closed_at: Time;
    is_private: boolean;
    /** What he thinks will go wrong. Without an entry it is about a meeting. */
    feared: string;
    /** Did it go as he feared? */
    came_true: "no" | "partly" | "yes";
  };
  good_things: { note: string };
  evenings: {
    note: string;
    fact_story: string;
    conduct: string;
    suggested_win: string;
    is_private: boolean;
  };
  daily_cards: {
    feel: string;
    remember: string;
    do_line: string;
    watch_emotion: string;
    watch_how: string;
    /** His own words, or what he accepted. */
    focus: string;
    done_at: Time;
    /** The AI's evening answer. */
    coach: EveningAnswer & Read;
    /** Only cards from before 28 December 2026 have a practice. Now there is one task: `focus`. */
    practice: Practice;
    practice_done: boolean;
    /** His word about the task. "small" counts like "full". */
    task_done: TaskSaid;
  };
  wins: { note: string; situation_id: string; source: "suggested" | "manual" };
  /** Something he did for how he feels. Never his words: what he writes for it is an entry. */
  activities: {
    activity: Activity;
    /** The hard entry it was for. */
    mood_check_id: string;
    lighter: boolean;
  };
  /** What the answers of one day cost, in millionths of a dollar. Only the server writes it. */
  ai_use: { ai: Ai; micros: number };
  /** What he was asked, and what he told. */
  talk: {
    /** The first talk, "Tell me more", or a Sunday. */
    kind: "first" | "more" | "sunday";
    /** Which question of that talk, from 1 on. */
    n: number;
    question: string;
    answer: string;
    /** He left it out. In a field of its own, because his other device may have his answer. */
    skipped: boolean;
    /** He said that the hard words in it are about something long over. */
    past: boolean;
    /** An AI has read this answer and saw no danger in it. */
    seen: boolean;
    /** The sentence of his that a question on Sunday is about. */
    about: Origin;
  };
  /** One line of his profile. Since when is `local_date`. */
  facts: {
    part: Part;
    line: string;
    /** Only for what drives him, where `line` is the thought. */
    more: More;
    /** Where he said it. Empty for what he wrote or changed himself. */
    sources: Origin[];
    /** true: "That's me". false: "Not me". Null: new. */
    mine: boolean;
    /** The day it stopped being true. */
    until: LocalDate;
  };
  /** One round of the twenty statements, 1 to 5 each, null for those he has not come to. */
  traits: { answers: (number | null)[] };
  /** A moment that shows how he handled something. Which entry, and never a word from it. */
  proofs: {
    ability: Ability;
    /** What the moment shows, which can be more or less than his own level. */
    level: number;
    mood_check_id: string;
    /** false: "No, that wasn't it". */
    mine: boolean;
  };
}

export type TableName = keyof Content;
export type ContentOf<T extends TableName> = { [K in keyof Content[T]]: Content[T][K] | null };
export type RecordOf<T extends TableName> = Base & ContentOf<T>;

/** Everything a delete must blank. A test checks this against the real columns. */
export const CONTENT_FIELDS: { [T in TableName]: (keyof Content[T] & string)[] } = {
  app_settings: [
    "time_zone",
    "slot_times",
    "repeat_minutes",
    "repeat_count",
    "unlock_all",
    "onboarded_at",
    "memory",
    "gemini_since",
    "gemini_answered_at",
    "hidden_names",
    "ai",
    "credit",
    "closed",
    "abilities",
  ],
  profiles: [
    "version",
    "pillar_scores",
    "interview",
    "strengths",
    "patterns",
    "beliefs",
    "blind_spots",
    "summary",
    "week",
  ],
  sprints: [
    "number",
    "pillar",
    "result",
    "feeling_shifts",
    "belief_shifts",
    "daily_actions",
    "starts_on",
    "ends_on",
    "status",
    "goals",
  ],
  mood_checks: ["side", "emotion", "note", "source", "review", "is_private"],
  situations: [
    "mood_check_id",
    "note",
    "fact",
    "story",
    "ownership",
    "choice",
    "words",
    "due_on",
    "status",
    "outcome",
    "closed_at",
    "is_private",
    "feared",
    "came_true",
  ],
  good_things: ["note"],
  evenings: ["note", "fact_story", "conduct", "suggested_win", "is_private"],
  daily_cards: [
    "feel",
    "remember",
    "do_line",
    "watch_emotion",
    "watch_how",
    "focus",
    "done_at",
    "coach",
    "practice",
    "practice_done",
    "task_done",
  ],
  wins: ["note", "situation_id", "source"],
  activities: ["activity", "mood_check_id", "lighter"],
  ai_use: ["ai", "micros"],
  talk: ["kind", "n", "question", "answer", "skipped", "past", "seen", "about"],
  facts: ["part", "line", "more", "sources", "mine", "until"],
  traits: ["answers"],
  proofs: ["ability", "level", "mood_check_id", "mine"],
};

export const TABLES = Object.keys(CONTENT_FIELDS) as TableName[];
