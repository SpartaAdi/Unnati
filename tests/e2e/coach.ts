import { type BrowserContext, expect, type Page } from "@playwright/test";
import { dayId } from "../../src/lib/store/local-store";
import { ANNA } from "../db/harness.ts";
import { ANSWERS } from "../unit/coach/ask-samples";
import { tap, title } from "./box";

export type Supabase = { db: { as(user: string): { query(sql: string, params?: unknown[]): Promise<unknown[]> } } };

/** As if he had said yes at this moment. */
export async function allow(supabase: Supabase, since = "2026-12-21T03:30:00Z") {
  const id = await dayId(ANNA, "app_settings", "only");
  await supabase.db
    .as(ANNA)
    .query(
      `insert into app_settings (id, local_date, gemini_since, gemini_answered_at) values ('${id}', '2026-12-21', '${since}', '${since}')`,
    );
}

type Body = { kind: keyof typeof ANSWERS; text?: string } & Record<string, unknown>;
type Answer = { status?: number; json?: unknown; after?: Promise<unknown> };
/** Answers for Gemini, and keeps what it was asked. */
export async function gemini(context: BrowserContext, answer: (body: Body, count: number) => Answer = () => ({})) {
  const asked: Body[] = [];
  await context.route("**/api/coach", async (route) => {
    const body = route.request().postDataJSON() as Body;
    asked.push(body);
    const { status = 200, json = ANSWERS[body.kind], after } = answer(body, asked.length);
    await after;
    await route.fulfill(status === 204 ? { status } : { status, json }).catch(() => {}); // the page may be gone
  });
  return asked;
}

export const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

/** Starts the evening. Until he has answered it, the question about Gemini comes first. */
export async function startEvening(page: Page) {
  await region(page, "Close the day").getByRole("button", { name: "Start" }).click();
  if ((await title(page).textContent()) === "Let Gemini read my words?") await tap(page, "No, keep them here");
  // That question has a box of its own, for names. A test is quick enough to type into it.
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
/** A running plan with one line and one thought for each pattern. */
export async function plan(supabase: Supabase, patterns = ["unheard"]) {
  const shifts = patterns.map((from) => ({ from, to: "Steady", how: `My own line for ${from}` }));
  await supabase.db.as(ANNA).query(
    `insert into sprints (id, local_date, created_at, number, pillar, result, feeling_shifts, belief_shifts, starts_on, ends_on, status)
     values (gen_random_uuid(), '2026-12-14', '2026-12-14T03:01:00Z', 1, 'career', 'Calm in every meeting', $1, $2, '2026-12-14', '2027-01-12', 'active')`,
    [JSON.stringify(shifts), JSON.stringify(patterns.map(() => ({ from: "The plan's thought", to: "The plan's truer one" })))],
  );
}

/** The morning card asks for itself, also while Growth is open. */
export const weekly = <T extends { kind: string }>(asked: T[]) => asked.filter((a) => a.kind === "week");
