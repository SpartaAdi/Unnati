import { addDays, type LocalDate } from "../day";
import type { ContentOf, Pillar } from "../records";
import type { PlanAnswer } from "./asks";
import { ACTIVITY_FITS } from "./activities";
import { nextTime, type Pattern, PLAYBOOK } from "./playbook";
import { practiceFor } from "./practices";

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

/** A plan from what he picked himself, in the playbook's words. */
export function ownPlan(input: {
  scores: Scores;
  patterns: Pattern[];
  cards: Parameters<typeof practiceFor>[1];
  today: LocalDate;
}): PlanAnswer {
  const { scores, patterns, cards, today } = input;
  const pillar = firstPillar(scores);
  const plans = patterns.map((pattern) => {
    const { from, to } = PLAYBOOK[pattern].belief;
    return { pattern, how: nextTime(pattern), belief: from, instead: to, activity: ACTIVITY_FITS[pattern][0], todo: null };
  });
  return { pillar, result: PILLARS[pillar].result, plans, practice: practiceFor(patterns[0], cards, today), focus: plans[0].how };
}

/** The feeling and the belief of a pattern stand at the same place in both lists. */
export function startSprint(input: { plan: PlanAnswer; today: LocalDate; number: number }): Partial<ContentOf<"sprints">> {
  const { plan, today, number } = input;
  return {
    number,
    pillar: plan.pillar,
    result: plan.result,
    feeling_shifts: plan.plans.map(({ pattern, how, activity, todo }) => ({
      from: pattern,
      to: PLAYBOOK[pattern].shift.to,
      how,
      ...(activity && { activity, todo: todo ?? null }),
    })),
    belief_shifts: plan.plans.map((p) => ({ from: p.belief, to: p.instead })),
    starts_on: today,
    ends_on: addDays(today, 29),
    status: "active",
  };
}

/** 1 on the first day. More than 30 once it is over. */
export const sprintDay = (startsOn: LocalDate, today: LocalDate): number =>
  Math.round((Date.parse(today) - Date.parse(startsOn)) / 86_400_000) + 1;
