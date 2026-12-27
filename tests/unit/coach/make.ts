import type { RecordOf } from "@/lib/records";
import type { TableName } from "@/lib/records";

let n = 0;
const make =
  <T extends TableName>(defaults: Partial<RecordOf<T>>) =>
  (fields: Partial<RecordOf<T>> = {}): RecordOf<T> => {
    const date = fields.local_date ?? "2026-12-21";
    const at = fields.created_at ?? `${date}T06:00:00.000Z`;
    return { id: `id-${++n}`, local_date: date, created_at: at, updated_at: at, deleted_at: null, ...defaults, ...fields } as RecordOf<T>;
  };
const review = { pattern: null, place: null, strength: 2, step: null, lighter: null } as const;
export const check = (
  fields: Partial<RecordOf<"mood_checks">> = {},
  about: Partial<NonNullable<RecordOf<"mood_checks">["review"]>> = {},
) => make<"mood_checks">({ side: "tough", source: "check" })({ ...fields, review: { ...review, ...about } });
export const situation = make<"situations">({ note: "It", status: "open", choice: null });
export const win = make<"wins">({ note: "I spoke up", source: "suggested" });
export const did = make<"activities">({ activity: "walk", mood_check_id: null, lighter: true });
export const good = make<"good_things">({ note: "Tea with my wife" });
export const settings = make<"app_settings">({ time_zone: "Asia/Kolkata" });
export const talk = make<"talk">({ kind: "first", n: null, question: "A question?", answer: "An answer", skipped: null, past: null, seen: null });
export const fact = make<"facts">({ part: "now", line: "A line.", more: null, sources: [], mine: null, until: null });
/** What one day cost, in dollars. */
export const used = (local_date: string, dollars: number, ai: "claude" | "gemini" = "claude") =>
  make<"ai_use">({ ai })({ local_date, micros: Math.round(dollars * 1e6) });
