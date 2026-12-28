import type { Page } from "@playwright/test";
import { questionFor } from "../../src/lib/coach/questions";
import { say, sheet, tap, title } from "./box";
import { ANNA } from "../db/harness.ts";
import { ANSWERS } from "../unit/coach/ask-samples";
import { allow, gemini, nobody, type Supabase, wrote } from "./coach";
import { expect, started, test } from "./test";

const at = (time: string) => new Date(`2026-12-23T${time}:00+05:30`);
async function open(page: Page, time = "11:00") {
  await page.clock.install({ time: at(time) });
  await page.goto("/today");
  await started(page);
  await page.getByRole("button", { name: "Take a moment" }).click();
  await expect(title(page)).toHaveText("Take a moment");
}

test("30 seconds before a meeting: breathe, what to aim for, one thing to remember", async ({ page, supabase }) => {
  await wrote(supabase as Supabase, { day: "2026-12-22", time: "15:00", note: "They cut me off", pattern: "unheard" });
  await open(page);
  await tap(page, "30 seconds before a meeting");
  await expect(sheet(page)).toContainText("Breathe in");
  await expect(sheet(page)).toContainText("0:30");
  await expect(sheet(page)).toContainText("My job is to be clear. They can decide.");
  await expect(sheet(page)).toContainText("Aim for");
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

test("quiet minutes with a question, on time even if the phone slept, and then the box", async ({ page }) => {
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
});

test("closing it early ends it", async ({ page }) => {
  await open(page, "13:00");
  await tap(page, "10 minutes");
  await page.clock.runFor(60_000);
  await tap(page, "Close");
  await page.clock.runFor(10 * 60_000);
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

const MESSAGE = "I asked for this file three times and you still ignore me!";

test("before he sends something: how it may sound, their side, and a calmer version", async ({ page, context, supabase }) => {
  await allow(supabase);
  const asked = await gemini(context);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page);
  await tap(page, "Before I say or send it");
  await expect(title(page)).toHaveText("Before I say or send it");
  await expect(sheet(page)).toContainText("It never becomes an entry.");
  await sheet(page).getByRole("textbox").fill(MESSAGE);
  await tap(page, "How does it sound?");
  await expect(sheet(page)).toContainText("They may not have seen that it was urgent.");
  await expect(sheet(page)).toContainText("It may sound as if you have given up on them.");
  await expect(sheet(page).getByRole("region", { name: "A calmer version" })).toContainText("Can you send it by four?");
  expect(asked.filter((a) => a.kind === "message")).toMatchObject([{ text: MESSAGE }]);
  await tap(page, "Copy");
  await expect(sheet(page).getByRole("status")).toHaveText("Copied");
  // His words are still there until he is done, and then they are nowhere.
  await tap(page, "Change it");
  await expect(sheet(page).getByRole("textbox")).toHaveValue(MESSAGE);
  await tap(page, "How does it sound?");
  await tap(page, "Done");
  await expect(sheet(page)).toHaveCount(0);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("three times");
  expect(await (supabase as Supabase).db.as(ANNA).query("select 1 from mood_checks union all select 1 from situations")).toEqual([]);
});

test("a calmer version that can't be shown is no word that his own is fine", async ({ page, context, supabase }) => {
  await allow(supabase);
  let calmer = "You killed the mood. Call me.";
  await gemini(context, (body) => (body.kind === "message" ? { json: { ...ANSWERS.message, sounds: "It sounds angry.", calmer } } : {}));
  await open(page);
  await tap(page, "Before I say or send it");
  await sheet(page).getByRole("textbox").fill(MESSAGE);
  await tap(page, "How does it sound?");
  await expect(sheet(page)).toContainText("It sounds angry.");
  await expect(sheet(page)).not.toContainText("as it is");
  await expect(sheet(page)).not.toContainText("killed");
  calmer = "";
  await tap(page, "Change it");
  await tap(page, "How does it sound?");
  await expect(sheet(page)).toContainText("You can say it as it is.");
});

test("when the AI sees danger in a message, the words are a private entry and nowhere else", async ({ page, context, supabase }) => {
  await allow(supabase);
  await gemini(context, () => ({ json: { danger: true } }));
  await open(page);
  await tap(page, "Before I say or send it");
  await sheet(page).getByRole("textbox").fill(MESSAGE);
  await tap(page, "How does it sound?");
  await expect(title(page)).toHaveText("You don't have to handle this alone.");
  await expect.poll(() => (supabase as Supabase).db.as(ANNA).query("select note, is_private from mood_checks")).toEqual([{ note: MESSAGE, is_private: true }]);
  await expect.poll(() => page.evaluate(() => JSON.stringify(localStorage))).not.toContain("three times");
});

test("when nobody answers, three lines to check it himself", async ({ page, supabase }) => {
  await nobody(supabase);
  await open(page);
  await tap(page, "Before I say or send it");
  await sheet(page).getByRole("textbox").fill(MESSAGE);
  await tap(page, "How does it sound?");
  await expect(sheet(page)).toContainText("Read it as if someone had sent it to you.");
  await expect(sheet(page).getByRole("button", { name: "Copy" })).toHaveCount(0);
});

test("unsafe words in a message open help", async ({ page, supabase }) => {
  await nobody(supabase);
  await open(page);
  await tap(page, "Before I say or send it");
  await sheet(page).getByRole("textbox").fill("I want to end my life");
  await tap(page, "How does it sound?");
  await expect(title(page)).toHaveText("You don't have to handle this alone.");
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
