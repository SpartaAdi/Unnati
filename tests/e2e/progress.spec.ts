import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { comeBack, look, note, say, tap } from "./box";
import { region, type Supabase, wrote } from "./coach";
import { expect, started, test } from "./test";

const at = (time: string, day = "2026-12-23") => new Date(`${day}T${time}:00+05:30`); // a Wednesday
async function open(page: Page, path: string, now = at("11:00")) {
  await page.clock.install({ time: now });
  await page.goto(path);
  await started(page);
}
const progress = (page: Page) => region(page, "My days");
const good = (supabase: Supabase, day: string, time = "12:00") => wrote(supabase, { day, time, note: "A long walk", side: "good" });

test("the days he was here and what comes next, the same on both devices", async ({ page, supabase, otherDevice }) => {
  await open(page, "/me");
  await expect(progress(page)).toContainText("Days I showed up: 0");
  await note(page, "Tea with my wife");
  await expect(progress(page)).toContainText("Days I showed up: 1");
  await expect(progress(page).getByRole("listitem").filter({ hasText: "Wednesday: I was here" })).toHaveCount(1);
  await expect(progress(page).getByRole("listitem").filter({ hasText: "not here" })).toHaveCount(6);
  await expect(progress(page)).not.toContainText(/points|EQ/);
  for (const name of ["My levels", "The look back on your week", "When it gets hard", "What I feared, what happened", "Then and now"])
    await expect(progress(page).getByText(name, { exact: true })).toBeVisible();
  await expect.poll(() => (supabase as Supabase).db.as(ANNA).query("select 1 from mood_checks")).toHaveLength(1);
  const other = await otherDevice();
  await open(other, "/me", at("11:05"));
  await expect(progress(other)).toContainText("Days I showed up: 1");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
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
  await expect(progress(page)).toContainText("Days I showed up: 0");
});

test("the hard hours wait for five hard moments", async ({ page, supabase }) => {
  for (const day of ["15", "16", "17", "18"]) await wrote(supabase, { day: `2026-12-${day}`, time: "15:00", note: "They cut me off", pattern: "unheard" });
  await open(page, "/growth");
  const coming = await look(page, "What keeps coming up");
  await expect(coming).toContainText("Not heard");
  await expect(region(page, "When it gets hard")).toHaveCount(0);
  await wrote(supabase, { day: "2026-12-22", time: "15:00", note: "They cut me off", pattern: "unheard" });
  await comeBack(page);
  const hard = region(page, "When it gets hard");
  await expect(hard).toContainText("Mostly in the afternoon.");
  await expect(hard).toContainText("0 good, 5 tough in 30 days");
  await expect(hard.getByRole("row", { name: /Afternoon/ }).getByRole("cell")).toHaveText(["0", "2", "1", "1", "1", "0", "0"]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("back after a stop: how fast, and only once he is back", async ({ page, supabase }) => {
  const did = (day: string) =>
    (supabase as Supabase).db.as(ANNA).query("insert into daily_cards (id, local_date, focus, task_done) values (gen_random_uuid(), $1, 'Tidy the desk.', 'small')", [day]);
  for (const day of ["2026-12-01", "2026-12-10", "2026-12-11"]) await did(day);
  await open(page, "/growth");
  await expect(region(page, "My 30 days")).toBeVisible();
  await expect(page.getByText(/After a stop/)).toHaveCount(0); // he is away, and nothing says so
  await page.getByRole("link", { name: "Today" }).filter({ visible: true }).click();
  await region(page, "For today").getByRole("button", { name: "Did it" }).click();
  await did("2026-12-14");
  await comeBack(page);
  await page.getByRole("link", { name: "Growth" }).filter({ visible: true }).click();
  await expect(page.getByText(/After a stop you were back in \d+ days/)).toBeVisible();
});
