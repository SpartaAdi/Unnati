import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { ANSWERS } from "../unit/coach/ask-samples";
import { comeBack, entries, sheet, tap, title } from "./box";
import { allow, gemini, region } from "./coach";
import { expect, FAILED_REQUEST, started, test } from "./test";

// 2026-12-20 is a Sunday, so on Monday morning there is something to look back on.
const at = (time: string, day = "2026-12-21") => new Date(`${day}T${time}:00+05:30`);
const CHANGE = { pattern: "unheard", how: "If I'm cut off, I wait one breath and finish." };
const WEEK = { ...ANSWERS.week, noticed: "Being cut off keeps coming up.", change: CHANGE };
type Supabase = { db: { as(user: string): { query(sql: string, params?: unknown[]): Promise<unknown[]> } } };

/** Four hard moments around 4 pm, and one good one. */
async function lastWeek(supabase: Supabase) {
  const wrote = async (day: string, time: string, side: string, note: string, pattern: string | null) =>
    supabase.db.as(ANNA).query(
      `insert into mood_checks (id, local_date, created_at, side, emotion, note, source, is_private, review)
       values (gen_random_uuid(), $1, $2, $3, $4, $5, 'check', false, $6)`,
      [day, at(time, day).toISOString(), side, side === "good" ? "Calm" : "Frustrated", note, JSON.stringify({ pattern, place: "work", strength: 2, step: null, lighter: null })],
    );
  await wrote("2026-12-15", "15:50", "tough", "They cut me off in the review", "unheard");
  await wrote("2026-12-16", "16:00", "tough", "They cut me off again", "unheard");
  await wrote("2026-12-17", "16:05", "tough", "They cut me off on the call", "unheard");
  await wrote("2026-12-18", "16:20", "tough", "My idea was talked over", "unheard");
  await wrote("2026-12-19", "11:30", "good", "A long walk", null);
}
async function plan(supabase: Supabase, patterns = ["unheard"]) {
  const shifts = patterns.map((from) => ({ from, to: "Steady", how: `My own line for ${from}` }));
  await supabase.db.as(ANNA).query(
    `insert into sprints (id, local_date, number, pillar, result, feeling_shifts, belief_shifts, starts_on, ends_on, status)
     values (gen_random_uuid(), '2026-12-14', 1, 'career', 'Calm in every meeting', $1, $2, '2026-12-14', '2027-01-12', 'active')`,
    [JSON.stringify(shifts), JSON.stringify(patterns.map(() => ({ from: "a", to: "b" })))],
  );
}
async function open(page: Page, path = "/growth", now = at("08:00")) {
  await page.clock.install({ time: now });
  await page.goto(path);
  await started(page);
}
const week = (page: Page) => region(page, "Your week");
const saved = (supabase: Supabase, sql: string) => supabase.db.as(ANNA).query(sql);

test("without Gemini the counts are there, and the line on Today leads to them once", async ({ page, context, supabase }) => {
  await lastWeek(supabase);
  const asked = await gemini(context);
  await open(page, "/today");
  await page.getByRole("button", { name: "Your week is ready" }).click();
  await expect(page).toHaveURL(/growth/);
  await expect(week(page)).toContainText("1 good, 4 tough. Not heard came up 4 times.");
  await expect(week(page).getByRole("button", { name: "Use this" })).toHaveCount(0);
  await page.goBack();
  await expect(page.getByRole("button", { name: "Your week is ready" })).toHaveCount(0);
  await page.reload();
  await started(page);
  await expect(entries(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Your week is ready" })).toHaveCount(0);
  expect(asked).toEqual([]);
});

test("with two entries there is no week", async ({ page, supabase }) => {
  await lastWeek(supabase);
  await saved(supabase, "update mood_checks set note = null, updated_at = now() where local_date > '2026-12-16'");
  await open(page);
  await expect(page.getByRole("region", { name: "What keeps coming up" })).toBeVisible();
  await expect(week(page)).toHaveCount(0);
});

test("one request for both devices, and Use this changes the plan once", async ({ page, context, supabase, otherDevice }) => {
  await allow(supabase, "2026-12-14T00:00:00Z");
  await lastWeek(supabase);
  await plan(supabase);
  const asked = await gemini(context, () => ({ json: WEEK }));
  await open(page);
  await expect(week(page)).toContainText(WEEK.noticed);
  await expect(week(page)).toContainText(WEEK.worked);
  const other = await otherDevice();
  const askedThere = await gemini(other.context());
  await open(other);
  await expect(week(other)).toContainText(WEEK.noticed);
  expect([asked.length, askedThere.length]).toEqual([1, 0]);
  expect(asked[0].lines).toHaveLength(5);

  await expect(week(page)).toContainText(CHANGE.how);
  await week(page).getByRole("button", { name: "Use this" }).click();
  await expect(week(page)).toContainText("In my plan now");
  await expect(week(page).getByRole("button", { name: "Use this" })).toHaveCount(0);
  await expect(region(page, "My 30 days")).toContainText(CHANGE.how);
  await expect
    .poll(() => saved(supabase, "select feeling_shifts->0->>'how' how, jsonb_array_length(feeling_shifts) n from sprints"))
    .toEqual([{ how: CHANGE.how, n: 1 }]);
  await comeBack(other);
  await expect(week(other).getByRole("button", { name: "Use this" })).toHaveCount(0);
  await expect.poll(() => saved(supabase, "select local_date::text d from profiles")).toEqual([{ d: "2026-12-20" }]);
});

test("a change for a full plan is not shown, and a new pattern joins a short one", async ({ page, context, supabase }) => {
  await allow(supabase, "2026-12-14T00:00:00Z");
  await lastWeek(supabase);
  await plan(supabase, ["unfair"]);
  await gemini(context, () => ({ json: WEEK }));
  await open(page);
  await week(page).getByRole("button", { name: "Use this" }).click();
  await expect(region(page, "My 30 days")).toContainText("My own line for unfair");
  await expect(region(page, "My 30 days")).toContainText(CHANGE.how);
  await expect(region(page, "My 30 days")).toContainText("If they don't agree, I failed.");
  await expect.poll(() => saved(supabase, "select jsonb_array_length(feeling_shifts) a, jsonb_array_length(belief_shifts) b from sprints")).toEqual([{ a: 2, b: 2 }]);
});

test("moves a reminder only on his yes, and takes a no", async ({ page, supabase, otherDevice }) => {
  await lastWeek(supabase);
  const other = await otherDevice();
  await open(page);
  await expect(week(page)).toContainText("Hard moments often come around 4 pm. Move the 2 pm reminder to 3:30 pm?");
  await week(page).getByRole("button", { name: "Leave it" }).click();
  await expect(week(page)).not.toContainText("Move the 2 pm reminder");
  await expect.poll(() => saved(supabase, "select week->'moved' moved from profiles")).toEqual([{ moved: false }]);
  expect(await saved(supabase, "select slot_times from app_settings where slot_times is not null")).toEqual([]);
  await open(other);
  await expect(week(other)).toBeVisible();
  await expect(week(other)).not.toContainText("Move the 2 pm reminder");

  await saved(supabase, "update profiles set week = null, updated_at = now() + interval '1 hour'");
  await comeBack(other);
  await week(other).getByRole("button", { name: "Move it" }).click();
  await expect(week(other)).not.toContainText("Move the 2 pm reminder");
  await expect.poll(() => saved(supabase, "select slot_times from app_settings")).toEqual([{ slot_times: ["10:00", "15:30", "18:00", "21:00"] }]);
});

test("the four areas again, and a new setup starts from them", async ({ page, supabase }) => {
  await lastWeek(supabase);
  await saved(
    supabase,
    `insert into profiles (id, local_date, created_at, pillar_scores, patterns) values (gen_random_uuid(), '2026-12-14', '2026-12-14T05:00:00Z',
     '{"health":3,"relationships":5,"career":4,"money":6}', '["unheard"]')`,
  );
  await open(page);
  await week(page).getByRole("button", { name: "Move it" }).click(); // now the last row has no scores
  await expect.poll(() => saved(supabase, "select count(*)::int n from profiles")).toEqual([{ n: 2 }]);
  await week(page).getByRole("button", { name: "Score the four areas" }).click();
  await expect(sheet(page).getByRole("slider", { name: "Health" })).toHaveValue("3");
  await sheet(page).getByRole("slider", { name: "Health" }).fill("7");
  await tap(page, "Save");
  await expect(sheet(page)).toBeHidden();
  await expect(week(page).getByRole("button", { name: "Score the four areas" })).toHaveCount(0);
  await expect
    .poll(() => saved(supabase, "select pillar_scores->'health' h from profiles where pillar_scores is not null order by created_at"))
    .toEqual([{ h: 3 }, { h: 7 }]);
  await page.getByRole("button", { name: "Set up my 30 days" }).click();
  if ((await title(page).textContent()) === "Let Gemini read my words?") await tap(page, "No, keep them here");
  await expect(sheet(page).getByRole("slider", { name: "Health" })).toHaveValue("7");
  await expect(sheet(page).getByRole("slider", { name: "Money" })).toHaveValue("6");
});

test("deleting an entry that was read takes Gemini's part away and keeps the counts", async ({ page, context, supabase }) => {
  await allow(supabase, "2026-12-14T00:00:00Z");
  await lastWeek(supabase);
  const asked = await gemini(context, () => ({ json: WEEK }));
  await open(page);
  await expect(week(page)).toContainText(WEEK.noticed);
  await page.getByRole("button", { name: "Friday 18 December" }).click();
  await page.getByRole("button", { name: /My idea was talked over/ }).click();
  await tap(page, "Delete");
  await tap(page, /^(Yes, delete|Delete)/);
  await expect(week(page)).not.toContainText(WEEK.noticed);
  await expect(week(page)).toContainText("1 good, 3 tough.");
  await page.clock.setSystemTime(at("10:30"));
  await page.clock.runFor(21_000);
  await page.waitForLoadState("networkidle");
  expect(asked).toHaveLength(1);
});

test("a private entry today hides it", async ({ page, supabase }) => {
  await lastWeek(supabase);
  await saved(
    supabase,
    `insert into mood_checks (id, local_date, created_at, updated_at, side, note, source, is_private) values (gen_random_uuid(), '2026-12-21', '2026-12-21T02:00:00Z', '2026-12-21T02:00:00Z', 'tough', 'x', 'check', true)`,
  );
  await open(page);
  await expect(page.getByRole("region", { name: "What keeps coming up" })).toBeVisible();
  await expect(week(page)).toHaveCount(0);
});

test.describe("when Gemini is down", () => {
  test.use({ expectedErrors: [FAILED_REQUEST] });
  test("it asks three times at most, an hour apart", async ({ page, context, supabase }) => {
    await allow(supabase, "2026-12-14T00:00:00Z");
    await lastWeek(supabase);
    const asked = await gemini(context, () => ({ status: 502, json: { error: "No answer" } }));
    await open(page);
    await expect.poll(() => asked.length).toBe(1);
    await expect(week(page)).toContainText("1 good, 4 tough.");
    for (const time of ["08:30", "09:05", "10:10", "11:15", "12:20"]) {
      await page.clock.setSystemTime(at(time));
      await page.clock.runFor(21_000);
      await page.waitForLoadState("networkidle");
    }
    expect(asked).toHaveLength(3);
  });
});
