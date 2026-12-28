import { type BrowserContext, expect, type Page } from "@playwright/test";
import type { Pattern } from "../../src/lib/coach/playbook";
import { taskFor } from "../../src/lib/coach/task";
import { dayId } from "../../src/lib/store/local-store";
import { ANNA } from "../db/harness.ts";
import { ANSWERS } from "../unit/coach/ask-samples";
import { sheet, title } from "./box";

export type Supabase = { db: { as(user: string): { query(sql: string, params?: unknown[]): Promise<unknown[]> } } };

/** Writes to his one row of settings, as his other device would. */
export async function settings(supabase: Supabase, fields: Record<string, unknown>) {
  const names = Object.keys(fields);
  await supabase.db.as(ANNA).query(
    `insert into app_settings (id, local_date, ${names.join(", ")}) values ($1, '2026-12-21', ${names.map((_, i) => `$${i + 2}`).join(", ")})
     on conflict (id) do update set ${names.map((name) => `${name} = excluded.${name}`).join(", ")}, updated_at = now()`,
    [await dayId(ANNA, "app_settings", "only"), ...Object.values(fields).map((v) => (v && typeof v === "object" && !Array.isArray(v) ? JSON.stringify(v) : v))],
  );
}
/** The yes he gave in the version before. It is still in his settings. */
export const allow = (supabase: Supabase, since = "2026-12-21T03:30:00Z") =>
  settings(supabase, { gemini_since: since, gemini_answered_at: since });
/** He chose "Nobody". */
export const nobody = (supabase: Supabase) => settings(supabase, { gemini_since: null, gemini_answered_at: "2026-12-20T03:30:00Z" });

export type Body = { kind: keyof typeof ANSWERS; text?: string; ai: "claude" | "gemini" } & Record<string, unknown>;
type Answer = { status?: number; json?: unknown; after?: Promise<unknown> };
/** Answers for the AI, whichever is asked, and keeps what it was asked. */
export async function gemini(context: BrowserContext, answer: (body: Body, count: number) => Answer = () => ({})) {
  const asked: Body[] = [];
  await context.route("**/api/coach", async (route) => {
    const ai = (await route.request().headerValue("x-unnati-ai")) as Body["ai"];
    const body = { ...(route.request().postDataJSON() as Body), ai };
    asked.push(body);
    const { status = 200, json = ANSWERS[body.kind], after } = answer(body, asked.length);
    await after;
    await route.fulfill(status === 204 ? { status } : { status, json }).catch(() => {}); // the page may be gone
  });
  return asked;
}

export const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

/** Starts the evening. */
export async function startEvening(page: Page) {
  await region(page, "Close the day").getByRole("button", { name: "Start" }).click();
  await expect(title(page)).toHaveText("How was today?");
}

interface Wrote {
  day: string;
  time: string;
  note: string;
  side?: "good" | "tough";
  pattern?: string | null;
  place?: "work" | "home" | null;
}
/** An entry from before, straight into the database. */
export async function wrote(supabase: Supabase, { day, time, note, side = "tough", pattern = null, place = "work" }: Wrote) {
  const at = new Date(`${day}T${time}:00+05:30`).toISOString();
  const [{ id }] = (await supabase.db.as(ANNA).query(
    `insert into mood_checks (id, local_date, created_at, updated_at, side, emotion, note, source, is_private, review)
     values (gen_random_uuid(), $1, $2, $2, $3, $4, $5, 'check', false, $6) returning id`,
    [day, at, side, side === "good" ? "Calm" : "Frustrated", note, JSON.stringify({ pattern, place, strength: 2, step: null, lighter: null })],
  )) as { id: string }[];
  return id;
}
/** An answer from the first talk. `over`: he said that it is long over. */
export async function answered(supabase: Supabase, n: number, question: string, answer: string, { day = "2026-12-20", over = null as true | null } = {}) {
  const [{ id }] = (await supabase.db.as(ANNA).query(
    `insert into talk (id, local_date, created_at, updated_at, kind, n, question, answer, past) values (gen_random_uuid(), $1, $2, $2, 'first', $3, $4, $5, $6) returning id`,
    [day, new Date(`${day}T09:00:00+05:30`).toISOString(), n, question, answer, over],
  )) as { id: string }[];
  return id;
}
/** A running plan with one line and one thought for each pattern. */
export async function plan(supabase: Supabase, patterns = ["unheard"]) {
  const shifts = patterns.map((from) => ({ from, to: "Steady", how: `My own line for ${from}` }));
  await supabase.db.as(ANNA).query(
    `insert into sprints (id, local_date, created_at, number, pillar, result, feeling_shifts, belief_shifts, starts_on, ends_on, status)
     values (gen_random_uuid(), '2026-12-14', '2026-12-14T03:01:00Z', 1, 'career', 'Calm in every meeting', $1, $2, '2026-12-14', '2027-01-12', 'active')`,
    [JSON.stringify(shifts), JSON.stringify(patterns.map(() => ({ from: "The plan's thought", to: "The plan's truer one" })))],
  );
}

/** The app's own one thing for a day, when there is no plan and no advice. */
export const ownTask = (date: string, pattern: Pattern | null = null) => taskFor({ saved: undefined, coach: null, sprint: null, pattern, date });
/** His abilities, each with the level he set and the day he set it. */
export const abilities = (supabase: Supabase, set: Record<string, [level: number, since: string]>) =>
  settings(supabase, { abilities: Object.fromEntries(Object.entries(set).map(([key, [level, since]]) => [key, { level, since }])) });
/** A moment that shows a level. */
export const proof = (supabase: Supabase, entry: string, ability: string, level: number, day: string) =>
  supabase.db.as(ANNA).query("insert into proofs (id, local_date, ability, level, mood_check_id) values (gen_random_uuid(), $1, $2, $3, $4)", [day, ability, level, entry]);
/** Picks the second of the five lines for every ability that has none yet. */
export async function allLevels(page: Page) {
  const open = sheet(page).getByRole("group", { name: /which line fits you today/ });
  for (let left = await open.count(); left > 0; left--) {
    await open.first().getByRole("radio").nth(1).click({ force: true });
    await expect(open).toHaveCount(left - 1);
  }
}
