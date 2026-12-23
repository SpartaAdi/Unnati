import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { comeBack, note, say, tap } from "./box";
import { region, type Supabase, wrote } from "./coach";
import { expect, started, test } from "./test";

const at = (time: string, day = "2026-12-23") => new Date(`${day}T${time}:00+05:30`); // a Wednesday
async function open(page: Page, path: string, now = at("11:00")) {
  await page.clock.install({ time: now });
  await page.goto(path);
  await started(page);
}
const progress = (page: Page) => region(page, "My progress");
const good = (supabase: Supabase, day: string, time = "12:00") => wrote(supabase, { day, time, note: "A long walk", side: "good" });

test("points, days and what comes next, the same on both devices", async ({ page, supabase, otherDevice }) => {
  await open(page, "/me");
  await expect(progress(page)).toContainText("Level 1: Noticing");
  await expect(progress(page)).toContainText("0 of 200 points");
  await expect(progress(page)).toContainText("Days I showed up: 0");
  await note(page, "Tea with my wife");
  await expect(progress(page)).toContainText("10 of 200 points");
  await expect(progress(page).getByRole("listitem").filter({ hasText: "Wednesday: I was here" })).toHaveCount(1);
  await expect(progress(page).getByRole("listitem").filter({ hasText: "not here" })).toHaveCount(6);
  await progress(page).getByRole("button", { name: "How points work" }).click();
  await expect(progress(page)).toContainText("Closing the day25");
  for (const name of ["Your week", "EQ score", "When it gets hard", "What drives me", "Then and now"])
    await expect(progress(page).getByText(name, { exact: true })).toBeVisible();
  await expect.poll(() => (supabase as Supabase).db.as(ANNA).query("select 1 from mood_checks")).toHaveLength(1);
  const other = await otherDevice();
  await open(other, "/me", at("11:05"));
  await expect(progress(other)).toContainText("10 of 200 points");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("a new level is said once, and a new device has nothing to announce", async ({ page, supabase, otherDevice }) => {
  for (let i = 1; i <= 19; i++) await good(supabase, "2026-12-22", `08:${String(i).padStart(2, "0")}`);
  await open(page, "/today");
  const line = page.getByRole("button", { name: "Level 2: Naming" });
  await expect(page.getByRole("list", { name: "Today so far" })).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("unnati:level-seen"))).toBe("1");
  await note(page, "Tea");
  await line.click();
  await expect(progress(page)).toContainText("200 of 500 points");
  await page.goto("/today");
  await started(page);
  await expect(page.getByRole("list", { name: "Today so far" })).toBeVisible();
  await expect(line).toHaveCount(0);
  const other = await otherDevice();
  await open(other, "/today", at("11:05"));
  await expect.poll(() => other.evaluate(() => localStorage.getItem("unnati:level-seen"))).toBe("2");
  await expect(other.getByRole("button", { name: /^Level/ })).toHaveCount(0);
});

test("after some days away he is welcome, and it goes when he writes", async ({ page, supabase }) => {
  await good(supabase, "2026-12-20");
  await open(page, "/today");
  const line = page.getByText("Welcome back. Nothing to catch up on.");
  await expect(line).toBeVisible();
  await note(page, "Tea");
  await expect(line).toHaveCount(0);
});

test("no cheerful welcome on a day with a private entry", async ({ page, supabase }) => {
  await good(supabase, "2026-12-20");
  await open(page, "/today");
  await say(page, "I want to end my life");
  await tap(page, "Done");
  await expect(page.getByRole("button", { name: "Talk to someone" })).toBeVisible();
  await expect(page.getByText(/Welcome back/)).toHaveCount(0);
});

test("two days away are nothing special", async ({ page, supabase }) => {
  await good(supabase, "2026-12-21");
  await open(page, "/today");
  await expect(region(page, "Good morning")).toBeVisible();
  await expect(page.getByText(/Welcome back/)).toHaveCount(0);
});

test("a private entry adds nothing", async ({ page }) => {
  await open(page, "/me");
  await say(page, "I want to end my life");
  await tap(page, "Done");
  await expect(progress(page)).toContainText("0 of 200 points");
  await expect(progress(page)).toContainText("Days I showed up: 0");
});

test("the EQ score and the hard hours wait for enough days", async ({ page, supabase }) => {
  for (const day of ["15", "16", "17", "18"]) await wrote(supabase, { day: `2026-12-${day}`, time: "15:00", note: "They cut me off", pattern: "unheard" });
  await open(page, "/growth");
  await expect(region(page, "Past days")).toBeVisible();
  await expect(region(page, "EQ score")).toHaveCount(0);
  await expect(region(page, "When it gets hard")).toHaveCount(0);
  await wrote(supabase, { day: "2026-12-22", time: "15:00", note: "They cut me off", pattern: "unheard" });
  await comeBack(page);
  // 5 check-ins of 36 in nine days: 5 of 25. Five wins short: 0 of 25. The rest has nothing to count.
  const score = region(page, "EQ score");
  await expect(score).toContainText("10of 100");
  await expect(score).toContainText("5 of 25");
  await expect(score).not.toContainText("Recovery");
  await expect(score).not.toContainText("week ago");
  const hard = region(page, "When it gets hard");
  await expect(hard).toContainText("Mostly in the afternoon.");
  await expect(hard).toContainText("0 good, 5 tough in 30 days");
  await expect(hard.getByRole("row", { name: /Afternoon/ }).getByRole("cell")).toHaveText(["0", "2", "1", "1", "1", "0", "0"]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
