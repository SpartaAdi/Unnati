import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { look, row } from "./box";
import { wrote } from "./coach";
import { expect, started, test } from "./test";

const NOW = new Date("2026-12-24T14:20:00+05:30"); // a Thursday

const NAME = "How I'm changing";
const changing = (page: Page) => page.getByRole("dialog", { name: NAME });
async function open(page: Page, there = true) {
  await page.clock.install({ time: NOW });
  await page.goto("/growth");
  await started(page);
  if (there) await look(page, NAME);
}

test("is not there before he has written on two days", async ({ page, supabase }) => {
  await wrote(supabase, { day: "2026-12-24", time: "11:00", note: "They cut me off", pattern: "unheard" });
  await open(page, false);
  await expect(row(page, "What keeps coming up")).toContainText("Not heard, once, at work");
  await expect(row(page, NAME)).toHaveCount(0);
});

test("shows today, 14 days, what moves, and week by week", async ({ page, supabase }) => {
  const hard = (day: string, pattern: string, time = "11:00") => wrote(supabase, { day, time, note: "Hard", pattern });
  await hard("2026-12-24", "unheard");
  await wrote(supabase, { day: "2026-12-24", time: "13:00", note: "Tea", side: "good" });
  await wrote(supabase, { day: "2026-12-23", time: "13:00", note: "They cut in and I finished", side: "good", pattern: "unheard" });
  await hard("2026-12-22", "unheard");
  await hard("2026-12-21", "unheard");
  const read = [await hard("2026-12-15", "replaying"), await hard("2026-12-14", "replaying"), await hard("2026-12-14", "replaying", "16:00")];
  await supabase.db.as(ANNA).query(
    `insert into profiles (id, local_date, created_at, updated_at, week) values (gen_random_uuid(), '2026-12-20', '2026-12-20T14:00:00Z', '2026-12-20T14:00:00Z', $1)`,
    [JSON.stringify({ noticed: "It replays most after calls with the client.", read })],
  );
  await open(page);
  const part = changing(page);
  await expect(part.locator("[data-day-said]")).toHaveText("Today: 1 good, 1 tough. Frustrated, Calm.");
  await expect(part.getByRole("table", { name: "14 days" }).getByRole("row")).toHaveCount(15);
  await expect(part.getByRole("row", { name: "Monday 14 December" })).toHaveText(/Monday 14 December\s*0\s*2\s*Frustrated/);
  await expect(part).toContainText("More latelyNot heard 3 times in 7 days, was 0");
  await expect(part).toContainText("Less latelyReplaying 0 times in 7 days, was 3");
  await expect(part).toContainText("Met calmlyOnce in two weeks");
  const weeks = part.getByRole("list", { name: "Week by week" });
  await expect(weeks.getByRole("listitem")).toHaveText([/^This week2 good, 3 tough. Mostly Not heard.$/, /^14 Dec to 20 Dec0 good, 3 tough. Mostly Replaying./]);
  await expect(part).not.toContainText("It replays most");
  await weeks.getByRole("button", { name: /14 Dec to 20 Dec/ }).click();
  await expect(part).toContainText("It replays most after calls with the client.");
  await expect(weeks.getByRole("button")).toHaveCount(1); // the others have nothing more to show
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("a touch on a day says what it was", async ({ page, supabase }) => {
  await wrote(supabase, { day: "2026-12-24", time: "11:00", note: "Hard", pattern: "unheard" });
  await wrote(supabase, { day: "2026-12-11", time: "11:00", note: "Hard", pattern: "unheard" });
  await open(page);
  const chart = changing(page).locator("[data-days]");
  const said = changing(page).locator("[data-day-said]");
  await expect(said).toHaveText("Today: 0 good, 1 tough. Frustrated.");
  const box = (await chart.boundingBox())!;
  await chart.click({ position: { x: 3, y: box.height / 2 } });
  await expect(said).toHaveText("Friday 11 December: 0 good, 1 tough. Frustrated.");
  await chart.click({ position: { x: box.width - 3, y: 10 } });
  await expect(said).toHaveText("Today: 0 good, 1 tough. Frustrated.");
});

test("the keyboard picks a day too", async ({ page, supabase }) => {
  await wrote(supabase, { day: "2026-12-24", time: "11:00", note: "Hard", pattern: "unheard" });
  await wrote(supabase, { day: "2026-12-23", time: "11:00", note: "Tea", side: "good" });
  await open(page);
  const day = changing(page).getByRole("slider", { name: "Day" });
  await day.focus();
  await expect(day).toHaveAttribute("aria-valuetext", "Today: 0 good, 1 tough. Frustrated.");
  await page.keyboard.press("ArrowLeft");
  await expect(day).toHaveAttribute("aria-valuetext", "Wednesday 23 December: 1 good, 0 tough. Calm.");
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowLeft");
  await expect(changing(page).locator("[data-day-said]")).toHaveText("Friday 11 December: 0 good, 0 tough.");
});

test("begins at the last day with an entry, and folds older weeks away", async ({ page, supabase }) => {
  for (const day of ["2026-12-22", "2026-12-15", "2026-12-08", "2026-12-01", "2026-11-24", "2026-11-17"])
    await wrote(supabase, { day, time: "11:00", note: "Hard", pattern: "unheard" });
  await wrote(supabase, { day: "2026-12-22", time: "12:00", note: "Tea", side: "good" });
  await open(page);
  const part = changing(page);
  await expect(part.locator("[data-day-said]")).toHaveText("Tuesday 22 December: 1 good, 1 tough. Frustrated, Calm.");
  const weeks = part.getByRole("list", { name: "Week by week" }).getByRole("listitem");
  await expect(weeks).toHaveCount(4);
  await part.getByRole("button", { name: "Show earlier weeks" }).click();
  await expect(weeks).toHaveCount(6);
  await expect(part.getByRole("button", { name: "Show earlier weeks" })).toHaveCount(0);
});
