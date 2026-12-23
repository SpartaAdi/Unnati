import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { sheet, tap, title } from "./box";
import { plan, region, type Supabase, wrote } from "./coach";
import { expect, started, test } from "./test";

// The plan in coach.ts runs from 14 December to 12 January, in Career.
async function open(page: Page, day: string, time = "11:00") {
  await page.clock.install({ time: new Date(`${day}T${time}:00+05:30`) });
  await page.goto("/growth");
  await started(page);
}
const card = (page: Page) => region(page, "My 30 days");
const sql = (supabase: Supabase, query: string, params?: unknown[]) => supabase.db.as(ANNA).query(query, params);
const scores = (supabase: Supabase, day: string, health: number, career: number) =>
  sql(
    supabase,
    `insert into profiles (id, local_date, created_at, pillar_scores) values (gen_random_uuid(), $1, $2, $3)`,
    [day, `${day}T03:00:00Z`, JSON.stringify({ health, relationships: 6, career, money: 6 })],
  );
test("borrows confidence from a strong area for the area of the plan", async ({ page, supabase }) => {
  await scores(supabase, "2026-12-14", 8, 3);
  await plan(supabase);
  await open(page, "2026-12-23");
  await card(page).getByRole("button", { name: "Borrow confidence" }).click();
  await expect(sheet(page).getByRole("radio", { name: "Health" })).toBeChecked();
  await expect(sheet(page).getByRole("radio", { name: "Career" })).toHaveCount(0);
  await sheet(page).getByRole("textbox").fill("I show up even when I'm tired");
  await tap(page, "Next");
  await expect(sheet(page)).toContainText("I show up even when I'm tired");
  await sheet(page).getByLabel("How do I do the same in Career?").fill("I speak once in every call, even when I'm unsure.");
  await tap(page, "Make it my focus");
  await expect(sheet(page)).toHaveCount(0);
  await expect
    .poll(() => sql(supabase, "select local_date::text d, focus f from daily_cards"))
    .toEqual([{ d: "2026-12-23", f: "I speak once in every call, even when I'm unsure." }]);
  const left = await page.evaluate(() => JSON.stringify(localStorage));
  expect(left).not.toContain("tired");
  expect(JSON.stringify(await sql(supabase, "select * from profiles"))).not.toContain("tired");
});

test("after the day is closed it becomes tomorrow's focus", async ({ page, supabase }) => {
  await plan(supabase);
  await sql(supabase, "insert into evenings (id, local_date) values (gen_random_uuid(), '2026-12-23')");
  await open(page, "2026-12-23", "21:30");
  await card(page).getByRole("button", { name: "Borrow confidence" }).click();
  await sheet(page).getByRole("textbox").fill("I prepare");
  await tap(page, "Next");
  await sheet(page).getByRole("textbox").fill("I prepare one line");
  await tap(page, "Make it my focus for tomorrow");
  await expect.poll(() => sql(supabase, "select local_date::text d from daily_cards")).toEqual([{ d: "2026-12-24" }]);
});

test("after 30 days: the four areas first, then what changed, then the next plan", async ({ page, supabase }) => {
  await scores(supabase, "2026-12-14", 4, 3);
  await plan(supabase);
  for (const day of ["2026-12-14", "2026-12-15", "2026-12-16", "2027-01-10", "2027-01-11", "2027-01-12"])
    for (const time of day < "2027" ? ["12:00"] : ["09:00", "12:00", "15:00", "19:00"])
      await wrote(supabase, { day, time, note: "A long walk", side: "good" });
  await sql(
    supabase,
    "insert into wins (id, local_date, created_at, note, source) values (gen_random_uuid(), '2027-01-05', '2027-01-05T05:00:00Z', 'I spoke up', 'manual')",
  );
  await open(page, "2027-01-13");
  await expect(card(page)).toContainText("30 days done");
  await expect(card(page).getByRole("button", { name: "Plan the next 30 days" })).toHaveCount(0);
  await expect(card(page).getByRole("button", { name: "Borrow confidence" })).toHaveCount(0);
  await card(page).getByRole("button", { name: "Score the four areas" }).click();
  await expect(title(page)).toHaveText("How is life now?");
  await sheet(page).getByRole("slider", { name: "Career" }).fill("7");
  await tap(page, "Save");
  await expect(card(page).getByRole("row", { name: /Career/ })).toContainText("3");
  await expect(card(page).getByRole("row", { name: /Career/ })).toContainText("7");
  await expect(card(page).getByRole("row", { name: /EQ score/ }).getByRole("cell")).toHaveText(["15", "61"]);
  await expect(card(page)).toContainText("Wins: 1");
  await card(page).getByRole("button", { name: "Plan the next 30 days" }).click();
  await expect(title(page)).not.toHaveText("My 30 days");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("earlier plans can be read again", async ({ page, supabase }) => {
  await plan(supabase);
  await sql(supabase, "update sprints set status = 'archived', updated_at = now() + interval '1 second'");
  await sql(
    supabase,
    `insert into sprints (id, local_date, created_at, number, pillar, result, feeling_shifts, starts_on, ends_on, status)
     values (gen_random_uuid(), '2026-12-22', '2026-12-22T03:00:00Z', 2, 'health', 'Rested', '[]', '2026-12-22', '2027-01-20', 'active')`,
  );
  await open(page, "2026-12-23");
  await expect(card(page)).toContainText("Rested");
  await expect(card(page)).not.toContainText("Calm in every meeting");
  await card(page).getByRole("button", { name: "Earlier plans" }).click();
  await expect(card(page)).toContainText("Calm in every meeting");
  await expect(card(page)).toContainText("Career, from Monday 14 December");
});
