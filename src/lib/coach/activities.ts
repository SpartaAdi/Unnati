/**
 * Something to do for 5 to 20 minutes, for how he feels. The thirty seconds are for the body, the ways out for the
 * problem, the practice for the day in passing. Why these ten: docs/superpowers/specs/2026-12-25-unnati-activities-design.md
 */
import type { LocalDate } from "../day";
import type { RecordOf } from "../records";
import { isPattern, type Pattern } from "./playbook";
import type { Practice } from "./practice-lines";
import { bestFirst, chance } from "./tally";

interface About {
  name: string;
  minutes: number;
  /** What to do, or the question to write about. Gemini's sentence, made for the moment, stands here instead. */
  todo: string;
  /** Without writing: how it goes. With writing: how it ends. */
  steps: string[];
}

/** He writes these in the one box, and what he writes is an entry. */
const WRITTEN = {
  write: {
    name: "Write it out",
    minutes: 10,
    todo: "What happened, what did I feel, and what would I tell a friend in my place?",
    steps: ["Don't correct anything. End with one thing you see differently now."],
  },
  worry: {
    name: "Worry on paper",
    minutes: 10,
    todo: "What am I worried about, and which part of it can I do something about?",
    steps: ["One worry per line. Next to it: what you can do, and when."],
  },
  proof: {
    name: "List my proof",
    minutes: 5,
    todo: "What are three things I have done that show I can do this?",
    steps: ["Only facts, small ones too."],
  },
  prepare: {
    name: "Prepare the talk",
    minutes: 10,
    todo: "What happened, how did it affect me, and what do I ask for?",
    steps: ["One line for each. Read it aloud once."],
  },
  thank: {
    name: "Write a thank-you",
    minutes: 5,
    todo: "Who helped me lately, and what exactly did they do?",
    steps: ["Send it if you like."],
  },
} satisfies Record<string, About>;
const DONE = {
  walk: {
    name: "Walk without my phone",
    minutes: 15,
    todo: "Walk at an easy pace and look at what is around you.",
    steps: ["Leave the phone, or put it on silent.", "When the thought comes back, name it and look up again."],
  },
  breathe: {
    name: "Breathe slowly",
    minutes: 5,
    todo: "Breathe out longer than you breathe in.",
    steps: ["Sit down. Let your shoulders drop.", "When a thought comes, go back to the next breath out."],
  },
  loosen: {
    name: "Loosen my body",
    minutes: 10,
    todo: "Tense one part of your body for five seconds, then let go for ten.",
    steps: ["Hands, shoulders, face, stomach, legs, feet.", "Breathe out each time you let go."],
  },
  talk: {
    name: "Talk to someone I trust",
    minutes: 15,
    todo: "Tell it once, then ask: what do you see that I don't?",
    steps: ["Ask if they have ten minutes.", "Then talk about something else."],
  },
  enjoy: {
    name: "Do something I enjoy",
    minutes: 20,
    todo: "Pick one thing that is only for you: music, cooking, a game, a call with a friend.",
    steps: ["Start now, or pick the hour.", "No work beside it."],
  },
} satisfies Record<string, About>;

export type Activity = keyof typeof WRITTEN | keyof typeof DONE;
export const ACTIVITIES: Record<Activity, About> = { ...WRITTEN, ...DONE };
export const ACTIVITY_KEYS = Object.keys(ACTIVITIES) as Activity[];
export const isActivity = (value: unknown): value is Activity => ACTIVITY_KEYS.includes(value as Activity);
export const isWritten = (activity: Activity): boolean => activity in WRITTEN;

/** One of them, and how to do it this time. Null: the app's own sentence. */
export interface Todo {
  activity: Activity;
  todo: string | null;
}
export const lineOf = ({ activity, todo }: Todo): string => todo ?? ACTIVITIES[activity].todo;
export const withMinutes = (activity: Activity): string => `${ACTIVITIES[activity].name}, ${ACTIVITIES[activity].minutes} minutes`;

/** Which of them fit. After anger a calm one comes first: letting it out does not help. */
export const ACTIVITY_FITS: Record<Pattern, Activity[]> = {
  unfair: ["breathe", "prepare", "walk", "talk"],
  unheard: ["prepare", "breathe", "walk"],
  off_plan: ["walk", "write", "enjoy"],
  held_back: ["prepare", "write", "talk"],
  replaying: ["write", "walk", "enjoy"],
  criticised: ["breathe", "write", "talk"],
  not_enough: ["proof", "thank", "talk"],
  too_much: ["loosen", "walk", "worry"],
  tension: ["breathe", "prepare", "thank"],
  worried: ["worry", "loosen", "walk"],
};
const ANY: Activity[] = ["walk", "write", "enjoy"];

type Row = RecordOf<"activities">;
type Check = RecordOf<"mood_checks">;

/** The best first: what is planned for this pattern, then what fits, both in the order of what made it lighter before. */
export function activityOrder(pattern: Pattern | null, rows: Row[], planned?: Activity | null): Activity[] {
  const fits = pattern ? ACTIVITY_FITS[pattern] : ANY;
  const tries = rows.flatMap(({ activity, lighter }) => (isActivity(activity) && lighter !== null ? [{ option: activity, helped: lighter }] : []));
  return bestFirst([...new Set([...(planned ? [planned] : []), ...fits])], tries);
}

export interface Lift {
  activity: Activity;
  helped: number;
  tried: number;
}
/** How often each made it lighter, the best first. */
export const whatLifts = (rows: Row[]): Lift[] =>
  ACTIVITY_KEYS.map((activity) => {
    const mine = rows.filter((r) => r.activity === activity && r.lighter !== null);
    return { activity, helped: mine.filter((r) => r.lighter).length, tried: mine.length };
  })
    .filter((l) => l.tried)
    .sort((a, b) => chance(b.helped, b.tried) - chance(a.helped, a.tried));

/** What he has planned for a pattern, in his 30 days. */
export function plannedFor(pattern: Pattern | null, sprint: Pick<RecordOf<"sprints">, "feeling_shifts"> | null): Todo | null {
  const plan = sprint?.feeling_shifts?.find((s) => s.from === pattern);
  return isActivity(plan?.activity) ? { activity: plan.activity, todo: plan.todo ?? null } : null;
}

/** All that fit a pattern, the best first, each with its sentence. */
export function todosFor(
  pattern: Pattern | null,
  { rows, sprint }: { rows: Row[]; sprint: Pick<RecordOf<"sprints">, "feeling_shifts"> | null },
): Todo[] {
  const planned = plannedFor(pattern, sprint);
  return activityOrder(pattern, rows, planned?.activity).map((activity) =>
    activity === planned?.activity ? planned : { activity, todo: null },
  );
}

/** The same kind of thing twice on one page looks like a mistake. */
const SAME: Partial<Record<Practice, Activity>> = { walk: "walk", quiet: "breathe", breaths: "breathe", fact_story: "write", thank: "thank" };
/** After one, it is enough for now. */
const ENOUGH_MS = 60 * 60_000;
export const justDid = (rows: Row[], now: Date): boolean =>
  rows.some((r) => r.lighter !== null && now.getTime() - Date.parse(r.created_at) < ENOUGH_MS);

export type TodoNow = ({ did: Row & { activity: Activity } } | { todo: Todo; entry: string | null }) | null;

/** The one activity for a day: for its newest hard entry, else from the advice, else for what comes up most. */
export function todoNow(input: {
  checks: Check[];
  rows: Row[];
  sprint: Pick<RecordOf<"sprints">, "feeling_shifts"> | null;
  /** Gemini's advice for the day. */
  coach: Partial<Todo> | null;
  /** What came up most, up to the evening before. */
  mostly: Pattern | null;
  practice: Practice;
  date: LocalDate;
}): TodoNow {
  const { rows, sprint, coach, practice, date } = input;
  const did = rows
    .filter((r): r is Row & { activity: Activity } => r.local_date === date && isActivity(r.activity))
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
    .at(-1);
  // What he writes for an activity is saved before the activity is, so it is not one more thing to do.
  const hard = input.checks.findLast(
    (c) => c.local_date === date && c.side === "tough" && !c.is_private && (!did || Date.parse(c.created_at) > Date.parse(did.created_at)),
  );
  if (did && !hard) return { did };
  const of = (pattern: Pattern | null) => {
    const all = todosFor(pattern, { rows, sprint });
    return all.find((t) => t.activity !== SAME[practice]) ?? all[0];
  };
  if (hard) {
    const reply = hard.review?.reply;
    const said = reply && "way" in reply && !reply.missed && isActivity(reply.activity) ? { activity: reply.activity, todo: reply.todo ?? null } : null;
    const pattern = hard.review?.pattern;
    return { todo: said ?? of(isPattern(pattern) ? pattern : null), entry: hard.id };
  }
  if (isActivity(coach?.activity)) return { todo: { activity: coach.activity, todo: coach.todo ?? null }, entry: null };
  return input.mostly ? { todo: of(input.mostly), entry: null } : null;
}
