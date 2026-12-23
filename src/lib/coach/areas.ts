/** His four areas from week to week: his own scores, and one fact beside the area of his plan. */
import { addDays, type LocalDate } from "../day";
import type { Pillar, RecordOf } from "../records";
import { PILLAR_KEYS, type Scores } from "./sprint";
import { newest } from "./week";

type Profile = RecordOf<"profiles">;
type Sprint = Pick<RecordOf<"sprints">, "ends_on" | "created_at">;

/** A score is an opinion. This he can count, on 0 to 7 days. */
export const FACTS: Record<Pillar, { ask: string; row: string }> = {
  health: { ask: "On how many of the last 7 days did you exercise?", row: "Days I exercised" },
  relationships: {
    ask: "On how many of the last 7 days did you say what mattered, the same day?",
    row: "Days I said it the same day",
  },
  career: { ask: "On how many of the last 7 days did you speak up?", row: "Days I spoke up" },
  money: { ask: "On how many of the last 7 days did you keep to your spending plan?", row: "Days I kept to my spending plan" },
};

const MIDDLE = 5;
/** Where the sliders start. Only the four: the setup sends these to Gemini, and a fact belongs to its own week. */
export function lastScores(profiles: Profile[]): Scores {
  const last = newest(profiles, "pillar_scores");
  return Object.fromEntries(PILLAR_KEYS.map((key) => [key, last?.[key] ?? MIDDLE])) as Scores;
}

/** Scores from the last week of a plan are new enough to end it with. */
const FRESH_DAYS = 6;
export const endScores = (sprint: Sprint, profiles: Profile[]): Scores | undefined =>
  profiles.findLast(
    (p) => p.pillar_scores && p.local_date >= addDays(sprint.ends_on!, -FRESH_DAYS) && p.created_at > sprint.created_at,
  )?.pillar_scores ?? undefined;

/** Nothing scored on that Sunday or since. When his plan is over, "My 30 days" asks for the scores, and only there. */
export function scoringDue(
  profiles: Profile[],
  { sunday, today, sprint }: { sunday: LocalDate; today: LocalDate; sprint: Sprint | undefined },
): boolean {
  if (sprint?.ends_on && today > sprint.ends_on && !endScores(sprint, profiles)) return false;
  return !profiles.some((p) => p.pillar_scores && p.local_date >= sunday);
}

export interface Area {
  pillar: Pillar;
  scores: number[];
  /** Null for a week in which he was not asked or left it out. All null: no row. */
  days: (number | null)[] | null;
}
/** As many as fit on a phone: a month of Sundays and the day the plan began. */
const SHOWN = 6;

/** The latest scorings, the oldest first. A day counts once, with what he said last about each number. */
export function areas(profiles: Profile[]): { dates: LocalDate[]; rows: Area[]; newest: Profile } | null {
  const byDay = new Map<LocalDate, Profile>();
  for (const p of profiles) {
    if (!p.pillar_scores) continue;
    // A new plan made on the same day has scores of its own, but no fact. The fact he gave stays.
    const days = { ...byDay.get(p.local_date)?.pillar_scores?.days, ...p.pillar_scores.days };
    byDay.set(p.local_date, { ...p, pillar_scores: { ...p.pillar_scores, days } });
  }
  const shown = [...byDay.values()].sort((a, b) => a.local_date.localeCompare(b.local_date)).slice(-SHOWN);
  if (!shown.length) return null;
  return {
    dates: shown.map((p) => p.local_date),
    rows: PILLAR_KEYS.map((pillar) => {
      const days = shown.map((p) => p.pillar_scores!.days?.[pillar] ?? null);
      return { pillar, scores: shown.map((p) => p.pillar_scores![pillar]), days: days.some((d) => d !== null) ? days : null };
    }),
    newest: shown.at(-1)!,
  };
}

/** The first number against the last. Null while there is only one. */
export function change(values: (number | null)[]): string | null {
  const said = values.filter((v) => v !== null);
  if (said.length < 2) return null;
  const by = said.at(-1)! - said[0];
  return by === 0 ? "Same" : `${by > 0 ? "Up" : "Down"} ${Math.abs(by)}`;
}
