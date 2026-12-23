import { addDays, type LocalDate } from "../day";
import type { ContentOf, Pillar } from "../records";
import { nextTime, type Pattern, PLAYBOOK } from "./playbook";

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

export function startSprint(input: {
  pillar: Pillar;
  patterns: Pattern[];
  result: string;
  today: LocalDate;
  number: number;
}): Partial<ContentOf<"sprints">> {
  const { pillar, patterns, result, today, number } = input;
  return {
    number,
    pillar,
    result,
    feeling_shifts: patterns.map((p) => ({ from: p, to: PLAYBOOK[p].shift.to, how: nextTime(p) })),
    belief_shifts: patterns.map((p) => PLAYBOOK[p].belief),
    starts_on: today,
    ends_on: addDays(today, 29),
    status: "active",
  };
}

/** 1 on the first day. More than 30 once it is over. */
export const sprintDay = (startsOn: LocalDate, today: LocalDate): number =>
  Math.round((Date.parse(today) - Date.parse(startsOn)) / 86_400_000) + 1;
