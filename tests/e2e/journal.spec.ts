import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { ANSWERS } from "../unit/coach/ask-samples";
import { entries, look, openOnes, pick, plus, row, say, sheet, tap, title } from "./box";
import { allow, type Body, gemini, nobody, region, type Supabase } from "./coach";
import { expect, FAILED_REQUEST, started, test } from "./test";

test.use({ expectedErrors: [FAILED_REQUEST] });

// Monday 21 December 2026, 9 in the evening.
const TODAY = "2026-12-21";
const at = (time: string, day = TODAY) => new Date(`${day}T${time}:00+05:30`);
const PASTE = "Paste from my journal";
const { under: UNDER } = ANSWERS.tough as { under: string };
const box = (page: Page) => sheet(page).getByLabel("Paste the page here.");
const day = (page: Page) => sheet(page).getByLabel(/^(Choose the|The) day$/);
const button = (page: Page, name: string) => sheet(page).getByRole("button", { name, exact: true });
const saved = (supabase: Supabase) =>
  supabase.db.as(ANNA).query("select local_date::text d, source, side, note, is_private from mood_checks where deleted_at is null order by local_date desc, created_at");

/** Every answer is in. Left before that, the app asks again when it opens. */
const answered = (page: Page) =>
  expect.poll(() => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("unnati:gemini") ?? "{}").waiting ?? {}))).toEqual([]);

async function open(page: Page, time = "21:00", date = TODAY) {
  await page.clock.install({ time: at(time, date) });
  await page.goto("/today");
  await started(page);
}
/** To the page for a journal, through the one box. */
async function paste(page: Page) {
  await plus(page).click();
  await tap(page, PASTE);
  await expect(title(page)).toHaveText("From my journal");
}
/** A whole page of an earlier day. */
async function older(page: Page, date: string, text: string, side: "Good" | "Tough" = "Tough") {
  await pick(page, "Another day");
  await day(page).fill(date);
  await box(page).fill(text);
  await tap(page, side);
}

test("yesterday's page gets a reply like any entry, and stands under its day", async ({ page, context, supabase }) => {
  await allow(supabase);
  const asked = await gemini(context);
  await open(page);
  await paste(page);
  await expect(button(page, "Good")).toBeDisabled();
  await box(page).fill("The review went over time.\nNobody asked for my part.");
  // No day is chosen for him, so a wrong one never slips through.
  await expect(sheet(page)).toContainText("Pick the day first.");
  await expect(button(page, "Tough")).toBeDisabled();
  await pick(page, "Yesterday");
  await expect(sheet(page)).toContainText("Sunday 20 December");
  await tap(page, "Tough");
  await expect(sheet(page)).toContainText(UNDER);
  expect(asked.map((a) => [a.kind, a.when])).toEqual([["tough", "yesterday, journal"]]);
  await expect
    .poll(() => saved(supabase))
    .toEqual([{ d: "2026-12-20", source: "journal", side: "tough", note: "The review went over time.\nNobody asked for my part.", is_private: false }]);
  await page.keyboard.press("Escape");
  await expect(openOnes(page)).toHaveCount(1);
  await expect(page.getByRole("list", { name: "Today so far" })).toBeHidden();
  await page.goto("/growth");
  await look(page, "Past days");
  await page.getByRole("button", { name: "Sunday 20 December", exact: true }).click();
  await expect(page.getByRole("list", { name: "Sunday 20 December" })).toContainText("From my journal");
});

test("today's page is in the list without a time, and nowhere on the sky", async ({ page }) => {
  await open(page);
  await say(page, "Lunch was nice", "Good");
  await paste(page);
  await box(page).fill("A slow, warm day.");
  await pick(page, "Today");
  await tap(page, "Good");
  await expect(sheet(page)).toBeHidden();
  await expect(entries(page)).toHaveCount(2);
  await expect(entries(page).first()).toContainText("From my journal");
  await expect(entries(page).last()).toContainText("9:00 pm");
  await expect(page.getByRole("img", { name: "1 check-in today: good at 9 pm" })).toBeVisible();
});

test("older pages are filed one after the other: no reply, nothing stays open", async ({ page, context, supabase }) => {
  await allow(supabase);
  const asked = await gemini(context);
  await open(page);
  await paste(page);
  await older(page, "2026-12-18", "They cut me off twice.");
  await expect(title(page)).toHaveText("Saved to Friday 18 December.");
  await expect(sheet(page)).toContainText("Claude reads it for your next card. You find it in Growth, under Past days.");
  await tap(page, "Another page");
  await expect(title(page)).toHaveText("From my journal");
  await expect(box(page)).toHaveValue("");
  await expect(sheet(page).getByRole("radio", { checked: true })).toHaveCount(0);
  await older(page, "2025-03-04", "A walk with my sister.", "Good");
  await expect(title(page)).toHaveText("Saved to Tuesday 4 March 2025.");
  await tap(page, "Done");
  await expect(sheet(page)).toBeHidden();
  await expect(openOnes(page)).toHaveCount(0);
  // He is here today, whatever day the pages are from.
  await expect(page.getByText("Welcome back")).toHaveCount(0);
  await expect.poll(async () => (await saved(supabase)).length).toBe(2);
  // An AI looks at every entry once for danger. What else it says about an old page is not shown.
  await expect.poll(() => asked.map((a) => [a.kind, a.when])).toEqual([["tough", "3 days ago, journal"], ["good", "657 days ago, journal"]]);
  await page.goto("/growth");
  await look(page, "Past days");
  await page.getByRole("button", { name: "Tuesday 4 March 2025" }).click();
  await page.getByRole("button", { name: /A walk with my sister/ }).click();
  await expect(title(page)).toHaveText("From my journal");
  await expect(sheet(page)).not.toContainText((ANSWERS.good as { worked: string }).worked);
});

test("a day still to come is refused, and Another day can be any day before", async ({ page }) => {
  await open(page);
  await paste(page);
  await pick(page, "Another day");
  await box(page).fill("Something.");
  await expect(button(page, "Good")).toBeDisabled();
  await day(page).fill("2026-12-22");
  await expect(sheet(page)).toContainText("That day is still to come.");
  await expect(button(page, "Good")).toBeDisabled();
  // Typed as 26, the year is 0026. Then a grey button needs a reason too.
  await day(page).fill("0026-12-18");
  await box(page).focus();
  await expect(sheet(page)).toContainText("Check the year.");
  await expect(sheet(page)).toContainText("Pick the day first.");
  await day(page).fill("2026-12-20");
  await expect(sheet(page)).not.toContainText(/Check the year|Pick the day/);
  await expect(button(page, "Good")).toBeEnabled();
});

test("Command and Return go to what is still missing, then to Good or Tough", async ({ page }) => {
  await open(page);
  await paste(page);
  await box(page).fill("They cut me off twice.");
  await box(page).press("ControlOrMeta+Enter");
  await expect(sheet(page).getByRole("radio", { name: "Today" })).toBeFocused();
  await pick(page, "Yesterday");
  await box(page).press("ControlOrMeta+Enter");
  await expect(button(page, "Tough")).toBeFocused();
});

test("a page he has just pasted is the check-in, whatever day it is from", async ({ page }) => {
  await open(page, "14:05");
  await expect(page.getByRole("button", { name: "Tough", exact: true })).toBeVisible();
  await paste(page);
  await older(page, "2026-12-18", "They cut me off twice.");
  await tap(page, "Done");
  await expect(page.getByText("Next check-in at 6 pm")).toBeVisible();
});

test("the same page never comes in twice", async ({ page, supabase }) => {
  await open(page);
  await paste(page);
  await older(page, "2026-12-18", "They cut me off twice.");
  await tap(page, "Another page");
  await older(page, "2026-12-17", "They cut me off twice.\n");
  await expect(title(page)).toHaveText("This page is here already.");
  await expect(sheet(page)).toContainText("It is under Friday 18 December.");
  await tap(page, "Open it");
  await expect(sheet(page).getByLabel("Your words")).toHaveValue("They cut me off twice.");
  await expect.poll(async () => (await saved(supabase)).length).toBe(1);
});

test("a page on the wrong day can be moved, also from its entry", async ({ page, supabase }) => {
  await open(page);
  await paste(page);
  await box(page).fill("They cut me off twice.");
  await pick(page, "Yesterday");
  await tap(page, "Tough");
  await page.keyboard.press("Escape");
  await expect(openOnes(page)).toHaveCount(1);
  await page.goto("/growth");
  await look(page, "Past days");
  await page.getByRole("button", { name: "Sunday 20 December", exact: true }).click();
  await page.getByRole("button", { name: /They cut me off twice/ }).click();
  await expect(day(page)).toHaveValue("2026-12-20");
  await expect(sheet(page).getByRole("button", { name: /^Move it/ })).toHaveCount(0);
  await day(page).fill("2026-12-16");
  await tap(page, "Move it to Wednesday 16 December");
  await expect(sheet(page)).toHaveAccessibleName("Past days");
  await expect(page.getByRole("button", { name: "Wednesday 16 December", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sunday 20 December", exact: true })).toHaveCount(0);
  await expect.poll(async () => (await saved(supabase)).map((r) => (r as { d: string }).d)).toEqual(["2026-12-16"]);
  // That day is over, and he had not begun anything about it.
  await page.goto("/today");
  await expect(page.getByRole("button", { name: "Start" }).first()).toBeVisible();
  await expect(openOnes(page)).toHaveCount(0);
});

test("editing an old page changes its words and asks nothing", async ({ page, context, supabase }) => {
  await allow(supabase);
  const asked = await gemini(context);
  await open(page);
  await paste(page);
  await older(page, "2026-12-18", "They cut me off twice.");
  await tap(page, "Done");
  await answered(page);
  await page.goto("/growth");
  await look(page, "Past days");
  await page.getByRole("button", { name: "Friday 18 December", exact: true }).click();
  await page.getByRole("button", { name: /They cut me off twice/ }).click();
  await sheet(page).getByLabel("Your words").fill("They cut me off three times.");
  await tap(page, "Save");
  await expect(sheet(page)).toHaveAccessibleName("Past days");
  await expect.poll(async () => (await saved(supabase)).map((r) => (r as { note: string; d: string }))).toMatchObject([{ d: "2026-12-18", note: "They cut me off three times." }]);
  // Read once more for danger, and no reply is kept.
  await expect.poll(() => asked.map((a) => a.text)).toEqual(["They cut me off twice.", "They cut me off three times."]);
  await answered(page);
  await page.getByRole("button", { name: /They cut me off three times/ }).click();
  await expect(sheet(page).getByLabel("Your words")).toHaveValue("They cut me off three times.");
  await expect(sheet(page)).not.toContainText(UNDER);
  await page.goto("/today");
  await expect(page.getByRole("button", { name: "Start" }).first()).toBeVisible();
  await expect(openOnes(page)).toHaveCount(0);
});

test("dangerous words in an old page open help and nothing else", async ({ page, supabase }) => {
  await open(page);
  await paste(page);
  await older(page, "2026-12-18", "I want to end my life");
  await expect(sheet(page)).toContainText("Tele-MANAS");
  await expect(page.getByText("Saved to Friday")).toHaveCount(0);
  await expect.poll(() => saved(supabase)).toMatchObject([{ d: "2026-12-18", source: "journal", is_private: true }]);
  // A private page stays where it is.
  await page.goto("/growth");
  await look(page, "Past days");
  await page.getByRole("button", { name: "Friday 18 December", exact: true }).click();
  await page.getByRole("list", { name: "Friday 18 December" }).getByRole("button").first().click();
  await expect(sheet(page)).toContainText("Kept private");
  await expect(day(page)).toHaveCount(0);
});

test("when only the AI sees the danger in an old page, help opens after he is done", async ({ page, context, supabase }) => {
  await allow(supabase);
  await gemini(context, () => ({ json: { danger: true } }));
  await open(page);
  await paste(page);
  await older(page, "2026-12-18", "It would be easier for them without me around.");
  await expect(sheet(page)).toContainText("Tele-MANAS");
  await expect.poll(() => saved(supabase)).toMatchObject([{ is_private: true }]);
});

test("kept here, or while nobody answers, it says nothing about Claude and sends nothing", async ({ page, context, supabase }) => {
  await allow(supabase);
  const asked = await gemini(context);
  await open(page);
  await paste(page);
  await sheet(page).getByRole("checkbox", { name: "Keep this one here" }).check();
  await older(page, "2026-12-18", "Only for me.");
  await expect(title(page)).toHaveText("Saved to Friday 18 December.");
  await expect(sheet(page)).not.toContainText("Claude");
  await tap(page, "Done");
  await nobody(supabase);
  await page.reload();
  await started(page);
  await paste(page);
  await older(page, "2026-12-17", "Another one.");
  await expect(title(page)).toHaveText("Saved to Thursday 17 December.");
  await expect(sheet(page)).not.toContainText("Claude");
  expect(asked).toEqual([]);
});

test("a page I left halfway is still there, and the box for a moment keeps its own words", async ({ page }) => {
  await open(page);
  await plus(page).click();
  await sheet(page).getByRole("textbox").fill("A moment");
  await tap(page, PASTE);
  await expect(box(page)).toHaveValue("");
  await box(page).fill("Half a page");
  await page.keyboard.press("Escape");
  await page.reload();
  await started(page);
  await plus(page).click();
  await expect(sheet(page).getByRole("textbox")).toHaveValue("A moment");
  await tap(page, PASTE);
  await expect(box(page)).toHaveValue("Half a page");
});

test("after midnight, Today is still the evening before", async ({ page, supabase }) => {
  await open(page, "00:40", "2026-12-22");
  await paste(page);
  await box(page).fill("A long day.");
  await pick(page, "Today");
  await expect(sheet(page)).toContainText("Monday 21 December");
  await tap(page, "Good");
  await expect(sheet(page)).toBeHidden();
  await expect.poll(() => saved(supabase)).toMatchObject([{ d: "2026-12-21" }]);
});

const evenings = (asked: Body[]) => asked.filter((a) => a.kind === "evening") as unknown as { lines: { when: string; fresh?: true }[] }[];
test("last night's page makes this morning's card, until he is done with it", async ({ page, context, supabase }) => {
  await allow(supabase);
  const asked = await gemini(context);
  await open(page, "08:00");
  await paste(page);
  await box(page).fill("They cut me off twice.");
  await pick(page, "Yesterday");
  await tap(page, "Tough");
  await expect(sheet(page)).toContainText(UNDER);
  await page.keyboard.press("Escape");
  const morning = region(page, "Good morning");
  await expect(morning).toContainText(ANSWERS.evening.focus);
  expect(evenings(asked).map((e) => e.lines.map((l) => l.when))).toEqual([["today, journal"]]);
  await morning.getByRole("button", { name: "Done" }).click();
  await paste(page);
  await box(page).fill("One more thing about yesterday.");
  await pick(page, "Yesterday");
  await tap(page, "Good");
  await expect(sheet(page)).toBeHidden();
  await expect.poll(async () => (await saved(supabase)).length).toBe(2);
  await page.reload();
  await started(page);
  await page.waitForLoadState("networkidle");
  expect(evenings(asked)).toHaveLength(1);
});

test("on the other device it stands under the same day", async ({ page, otherDevice }) => {
  await open(page);
  await paste(page);
  await older(page, "2026-12-18", "They cut me off twice.");
  await expect(title(page)).toHaveText("Saved to Friday 18 December.");
  const other = await otherDevice();
  await other.clock.install({ time: at("21:05") });
  await expect
    .poll(async () => {
      await other.goto("/growth");
      return row(other, "Past days").textContent({ timeout: 2_000 }).catch(() => "");
    })
    .toContain("Friday 18 December");
  await look(other, "Past days");
  await expect(other.getByRole("button", { name: "Friday 18 December", exact: true })).toBeVisible();
});
