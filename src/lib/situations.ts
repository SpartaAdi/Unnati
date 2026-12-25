import { addDays, type LocalDate } from "./day";
import type { RecordOf, TableName } from "./records";

type Situation = RecordOf<"situations">;

/** Oldest first. A private one is never asked about. */
export const openSituations = (all: Situation[]): Situation[] =>
  all
    .filter((s) => s.status === "open" && !s.is_private)
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));

/** What he feared before a meeting. It has no entry and is nothing hard that he carries. */
export const isMeeting = (s: Situation): boolean => !s.mood_check_id && !!s.feared;

/** finish: no way out chosen yet. met: is the meeting over? still: is it still on your mind? week: a week old, let it go? */
export type Ask = "finish" | "met" | "said" | "did" | "still" | "week";

const JUST_NOW_MS = 60 * 60_000;

/** The one question to ask about it now, or null when its day has not come or he only just wrote it. */
export function askAbout(s: Situation, today: LocalDate, now: Date): Ask | null {
  if (now.getTime() - Date.parse(s.updated_at) < JUST_NOW_MS) return null;
  if (s.due_on && s.due_on > today) return null;
  if (s.local_date <= addDays(today, -7)) return "week";
  if (isMeeting(s)) return "met";
  if (!s.choice) return "finish";
  return { say: "said", do: "did", let_go: "still" }[s.choice] as Ask;
}

/** What else goes when an entry is deleted. A win can belong to a situation or straight to an entry. */
export function linkedTo(
  id: string,
  { situations, wins, activities }: { situations: Situation[]; wins: RecordOf<"wins">[]; activities: RecordOf<"activities">[] },
): { table: TableName; id: string }[] {
  const mine = situations.filter((s) => s.mood_check_id === id).map((s) => s.id);
  const from = new Set([id, ...mine]);
  return [
    ...mine.map((s) => ({ table: "situations" as const, id: s })),
    ...wins.filter((w) => from.has(w.situation_id ?? "")).map((w) => ({ table: "wins" as const, id: w.id })),
    ...activities.filter((a) => a.mood_check_id === id).map((a) => ({ table: "activities" as const, id: a.id })),
  ];
}
