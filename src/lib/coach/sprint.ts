import { addDays, type LocalDate } from "../day";
import type { ContentOf, Pillar } from "../records";
import { ABILITIES, type Ability, abilityFor, IN_FOCUS, type Level, MOST_ABILITIES, PATTERN_ABILITY } from "./abilities";
import { ACTIVITY_FITS } from "./activities";
import type { MonthAbility, MonthAnswer } from "./asks";
import type { Pattern } from "./playbook";
import type { Trait } from "./traits";
import { taskFor } from "./task";

export const PILLARS: Record<Pillar, { name: string; lines: [string, string, string, string]; result: string }> = {
  health: {
    name: "Health",
    lines: [
      "Tired most days. The body needs care first.",
      "Some good days, some heavy ones.",
      "Mostly strong and rested.",
      "Strong, rested and calm.",
    ],
    result: "I feel rested and calm on most days.",
  },
  relationships: {
    name: "Relationships",
    lines: [
      "Distant or tense with people close to me.",
      "Fine on the surface, some things unsaid.",
      "Close, with small bumps.",
      "Open, warm and easy.",
    ],
    result: "I say things calmly the same day, instead of carrying them.",
  },
  career: {
    name: "Career",
    lines: [
      "Stuck, or dreading the work.",
      "Getting by, not sure where it leads.",
      "Good work, growing steadily.",
      "Clear, trusted and growing.",
    ],
    result: "I stay calm and speak up in every meeting.",
  },
  money: {
    name: "Money",
    lines: [
      "Worried about money most weeks.",
      "Enough, but it still causes stress.",
      "Steady, with a plan.",
      "Calm about money, and it grows.",
    ],
    result: "I look at my money every week without stress.",
  },
};
export const PILLAR_KEYS = Object.keys(PILLARS) as Pillar[];
export type Scores = Record<Pillar, number>;

/** 0 to 3, 4 to 6, 7 and 8, 9 and 10. */
export const bandLine = (pillar: Pillar, score: number): string =>
  PILLARS[pillar].lines[score <= 3 ? 0 : score <= 6 ? 1 : score <= 8 ? 2 : 3];

/** Health first, unless it is steady. A tired body makes everything else harder. */
export const firstPillar = (scores: Scores): Pillar =>
  scores.health <= 6 ? "health" : PILLAR_KEYS.reduce((low, p) => (scores[p] < scores[low] ? p : low));

/** What the app offers for an ability by itself. Which level it is, only he can say. */
export function ownAbility(ability: Ability, pattern: Pattern | null = null): MonthAbility {
  const { how, belief } = ABILITIES[ability];
  return { ability, level: null, why: null, how, belief: belief.from, instead: belief.to, pattern, activity: pattern ? ACTIVITY_FITS[pattern][0] : "walk", todo: null };
}
/** For someone who has told nothing yet. */
const FIRST_TWO: Ability[] = ["calm", "speak_up"];

/** Six at most. What he has already stays, a new one makes room. */
function withRoom(abilities: MonthAbility[], his: Ability[]): MonthAbility[] {
  const spare = abilities.filter((a) => !his.includes(a.ability));
  const over = new Set(spare.slice(Math.max(0, MOST_ABILITIES - his.length)));
  return abilities.filter((a) => !over.has(a));
}

/** A plan without an AI: what his patterns ask for, the most frequent first. */
export function ownPlan({ scores, patterns, his = [], today }: { scores: Scores; patterns: Pattern[]; his?: Ability[]; today: LocalDate }): MonthAnswer {
  const pillar = firstPillar(scores);
  const from = new Map<Ability, Pattern | null>();
  for (const p of patterns) if (!from.has(PATTERN_ABILITY[p])) from.set(PATTERN_ABILITY[p], p);
  for (const a of [...his, ...FIRST_TWO]) if (!from.has(a) && (his.includes(a) || from.size < IN_FOCUS)) from.set(a, null);
  const all = [...from].map(([ability, pattern]) => ownAbility(ability, pattern));
  const abilities = withRoom(all, his);
  const sprint = { feeling_shifts: abilities.slice(0, IN_FOCUS).map((a) => ({ from: a.ability, to: "", how: a.how })) };
  const { full, small } = taskFor({ saved: undefined, coach: null, sprint, pattern: null, date: today });
  return { pillar, result: PILLARS[pillar].result, abilities, goals: [], focus: full, small };
}

/** The AI's plan with every ability he has already, so none of them is lost on the way. */
export function withHis(plan: MonthAnswer, his: Ability[]): MonthAnswer {
  const there = plan.abilities.map((a) => a.ability);
  const missing = his.filter((a) => !there.includes(a)).map((a) => ownAbility(a));
  return { ...plan, abilities: [...withRoom(plan.abilities, his), ...missing] };
}

/** One line for each ability in focus. The feeling and the belief stand at the same place in both lists. */
export function startSprint(input: { plan: MonthAnswer; focus: Ability[]; goals: Trait[]; today: LocalDate; number: number }): Partial<ContentOf<"sprints">> {
  const { plan, focus, goals, today, number } = input;
  const mine = focus.map((ability) => plan.abilities.find((a) => a.ability === ability) ?? ownAbility(ability));
  return {
    number,
    pillar: plan.pillar,
    result: plan.result,
    feeling_shifts: mine.map(({ ability, how, pattern, activity, todo }) => ({
      from: ability,
      to: ABILITIES[ability].levels[TOP_WORDS],
      how,
      pattern,
      ...(activity && { activity, todo: todo ?? null }),
    })),
    belief_shifts: mine.map((a) => ({ from: a.belief, to: a.instead })),
    goals,
    // The first task and its small version. The days after it have their own.
    daily_actions: plan.small ? [plan.focus, plan.small] : null,
    starts_on: today,
    ends_on: addDays(today, 29),
    status: "active",
  };
}
const TOP_WORDS = 4;
/** One new line from a Sunday, in the place of the one for the same ability. Null when the plan has no room for it. */
export function withChange(
  sprint: Pick<Partial<ContentOf<"sprints">>, "feeling_shifts" | "belief_shifts">,
  { ability, how }: { ability: Ability; how: string },
): Pick<Partial<ContentOf<"sprints">>, "feeling_shifts" | "belief_shifts"> | null {
  const lines = sprint.feeling_shifts ?? [];
  const beliefs = sprint.belief_shifts ?? [];
  const at = lines.findIndex((line) => abilityFor(line.from) === ability);
  if (at >= 0) return { feeling_shifts: lines.with(at, { ...lines[at], how }), belief_shifts: beliefs };
  if (lines.length >= IN_FOCUS) return null;
  return {
    feeling_shifts: [...lines, { from: ability, to: ABILITIES[ability].levels[TOP_WORDS], how, pattern: null }],
    // The belief of a line stands at the same place in the other list.
    belief_shifts: [...lines.map((_, i) => beliefs[i] ?? { from: "", to: "" }), ABILITIES[ability].belief],
  };
}
export type FirstLevels = Partial<Record<Ability, Level>>;
/** What he set stands from that day on. An ability he had, at the level it had, keeps its days. */
export function withLevels(
  had: ContentOf<"app_settings">["abilities"],
  set: FirstLevels,
  now: Partial<Record<Ability, Level>>,
  today: LocalDate,
): NonNullable<ContentOf<"app_settings">["abilities"]> {
  return Object.fromEntries(
    (Object.entries(set) as [Ability, Level][]).map(([ability, level]) => {
      const before = had?.[ability];
      return [ability, before && now[ability] === level ? before : { level, since: today }];
    }),
  );
}
/** 1 on the first day. More than 30 once it is over. */
export const sprintDay = (startsOn: LocalDate, today: LocalDate): number =>
  Math.round((Date.parse(today) - Date.parse(startsOn)) / 86_400_000) + 1;
