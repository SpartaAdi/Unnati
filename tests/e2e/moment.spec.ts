import type { Page } from "@playwright/test";
import { questionFor } from "../../src/lib/coach/questions";
import { dayId } from "../../src/lib/store/local-store";
import { ANNA } from "../db/harness.ts";
import { say, sheet, tap, title } from "./box";
import { region, type Supabase, wrote } from "./coach";
import { expect, started, test } from "./test";

const at = (time: string) => new Date(`2026-12-23T${time}:00+05:30`);
async function open(page: Page, time = "11:00") {
  await page.clock.install({ time: at(time) });
  await page.goto("/today");
  await started(page);
  await page.getByRole("button", { name: "Take a moment" }).click();
  await expect(title(page)).toHaveText("Take a moment");
}

test("30 seconds before a meeting: breathe, the focus, one thing to remember", async ({ page, supabase }) => {
  await wrote(supabase as Supabase, { day: "2026-12-22", time: "15:00", note: "They cut me off", pattern: "unheard" });
  await open(page);
  await tap(page, "30 seconds before a meeting");
  await expect(sheet(page)).toContainText("Breathe in");
  await expect(sheet(page)).toContainText("0:30");
  await expect(sheet(page)).toContainText("My job is to be clear. They can decide.");
  await expect(sheet(page)).toContainText("let me finish this point");
  await page.clock.runFor(5_000);
  await expect(sheet(page)).toContainText("Breathe out");
  await expect(sheet(page)).toContainText("0:25");
  await page.clock.runFor(26_000);
  await expect(sheet(page).getByRole("status")).toHaveText("Ready.");
  await expect(sheet(page).getByRole("button", { name: "Write it down" })).toHaveCount(0);
  await tap(page, "Done");
  await expect(sheet(page)).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("quiet minutes with a question, on time even if the phone slept, and then the box", async ({ page, supabase }) => {
  const s = supabase as Supabase;
  await s.db.as(ANNA).query(
    "insert into daily_cards (id, local_date, practice) values (gen_random_uuid(), '2026-12-23', 'quiet')",
  );
  await open(page, "13:00");
  await tap(page, "5 minutes");
  await expect(sheet(page)).toContainText(questionFor("2026-12-23"));
  await expect(sheet(page)).toContainText("5:00");
  // Asleep for six minutes: no tick came, and the clock still knows.
  await page.clock.setSystemTime(at("13:06"));
  await page.clock.runFor(1_000);
  await expect(sheet(page).getByRole("status")).toHaveText("Time's up.");
  await tap(page, "Write it down");
  await expect(title(page)).toHaveText("What's on your mind?");
  await tap(page, "Close");
  await expect(region(page, "For today").getByRole("button", { name: "Did it" })).toHaveAttribute("aria-pressed", "true");
});

test("the tick is there at once, however slow the server is", async ({ page, context, supabase }) => {
  const s = supabase as Supabase;
  await s.db.as(ANNA).query("insert into daily_cards (id, local_date, practice) values ($1, '2026-12-23', 'quiet')", [
    await dayId(ANNA, "daily_cards", "2026-12-23"),
  ]);
  await open(page, "13:00");
  await tap(page, "5 minutes");
  let slow = true;
  await context.route("**/rest/v1/**", async (route) => {
    while (slow) await new Promise((done) => setTimeout(done, 50));
    await route.fallback();
  });
  await page.clock.setSystemTime(at("13:06"));
  await page.clock.runFor(1_000);
  await tap(page, "Done");
  await expect(region(page, "For today").getByRole("button", { name: "Did it" })).toHaveAttribute("aria-pressed", "true");
  slow = false;
  await expect.poll(() => s.db.as(ANNA).query("select practice_done d from daily_cards")).toEqual([{ d: true }]);
});

test("closing it early ends it, and ticks nothing", async ({ page, supabase }) => {
  await (supabase as Supabase).db.as(ANNA).query(
    "insert into daily_cards (id, local_date, practice) values (gen_random_uuid(), '2026-12-23', 'quiet')",
  );
  await open(page, "13:00");
  await tap(page, "10 minutes");
  await page.clock.runFor(60_000);
  await tap(page, "Close");
  await page.clock.runFor(10 * 60_000);
  await expect(region(page, "For today").getByRole("button", { name: "Did it" })).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Take a moment" }).click();
  await expect(sheet(page).getByRole("button", { name: "10 minutes" })).toBeVisible();
});

test("on a day with a private entry there is only the breath", async ({ page }) => {
  await page.clock.install({ time: at("11:00") });
  await page.goto("/today");
  await started(page);
  await say(page, "I want to end my life");
  await tap(page, "Done");
  await page.getByRole("button", { name: "Take a moment" }).click();
  await tap(page, "5 minutes");
  await expect(sheet(page)).toContainText("Breathe in");
  await expect(sheet(page)).not.toContainText("?");
});

test("with Reduce Motion the circle stands still and the words change", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await tap(page, "30 seconds before a meeting");
  const size = () => page.getByTestId("breath").evaluate((e) => e.getBoundingClientRect().width);
  const before = await size();
  await page.clock.runFor(5_000);
  await expect(sheet(page)).toContainText("Breathe out");
  expect(await size()).toBe(before);
});
