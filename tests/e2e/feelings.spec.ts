import { ANNA } from "../db/harness.ts";
import { entries, pick, plus, say, sheet, tap, title } from "./box";
import { wrote } from "./coach";
import { expect, FAILED_REQUEST, started, test } from "./test";

test.use({ expectedErrors: [FAILED_REQUEST] });

const ADD = "+ Add your own";
const NOW = new Date("2026-12-21T08:50:00Z");

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: NOW });
  await page.goto("/today");
  await started(page);
});

test("a feeling of my own is saved like any other, and is there next time", async ({ page, supabase }) => {
  await plus(page).click();
  await tap(page, "Tough");
  await tap(page, ADD);
  const word = sheet(page).getByLabel("Your own feeling");
  await expect(word).toBeFocused();
  await word.fill("left out.");
  await tap(page, "Add");
  await expect(title(page)).toHaveText("Try this for 30 seconds");
  await tap(page, "Lighter");
  await expect(sheet(page)).toBeHidden();
  await expect(entries(page)).toContainText(["Left out"]);
  await expect
    .poll(() => supabase.db.as(ANNA).query("select side, emotion, note, is_private from mood_checks"))
    .toEqual([{ side: "tough", emotion: "Left out", note: null, is_private: false }]);

  await page.reload();
  await plus(page).click();
  await tap(page, "Tough");
  const feelings = sheet(page).getByRole("group", { name: "Feeling" }).getByRole("button");
  await expect(feelings.first()).toHaveText("Left out");
  await expect(feelings).toHaveCount(12);
  await feelings.first().click();
  await tap(page, "Same");
  await expect(entries(page)).toHaveCount(2);
  // It is a tough one, so Good does not offer it.
  await plus(page).click();
  await tap(page, "Good");
  await expect(sheet(page).getByRole("button", { name: "Calm" })).toBeVisible();
  await expect(sheet(page).getByRole("button", { name: "Left out" })).toHaveCount(0);
});

test("Return adds it too, and a word the app has already is not there twice", async ({ page }) => {
  await plus(page).click();
  await tap(page, "Good");
  await tap(page, ADD);
  await page.keyboard.type("calm");
  await page.keyboard.press("Enter");
  await expect(sheet(page)).toBeHidden();
  await expect(entries(page)).toContainText(["Calm"]);
  await plus(page).click();
  await tap(page, "Good");
  await expect(sheet(page).getByRole("button", { name: "Calm" })).toHaveCount(1);
});

test("correcting an entry takes my own word too, and it goes with the entry", async ({ page, supabase }) => {
  await say(page, "He cut me off three times in the review and nobody let me finish.");
  await tap(page, "Change");
  await tap(page, ADD);
  await sheet(page).getByLabel("Your own feeling").fill("Invisible");
  await tap(page, "Add");
  await expect(sheet(page).getByRole("radio", { name: "Invisible" })).toBeChecked();
  await expect(sheet(page).getByLabel("Your own feeling")).toBeHidden();
  await expect(sheet(page).getByRole("button", { name: ADD })).toBeFocused();
  await pick(page, "Drained");
  await pick(page, "Low");
  await tap(page, ADD);
  await sheet(page).getByLabel("Your own feeling").fill("invisible");
  await tap(page, "Add");
  await tap(page, "Later");
  await expect.poll(() => supabase.db.as(ANNA).query("select emotion from mood_checks")).toEqual([{ emotion: "Invisible" }]);
  await entries(page).getByRole("button").first().click();
  await expect(sheet(page).getByRole("radio", { name: "Invisible" })).toBeChecked();
  await tap(page, "Delete");
  await tap(page, "Delete");
  await expect(sheet(page)).toBeHidden();
  await plus(page).click();
  await tap(page, "Tough");
  await expect(sheet(page).getByRole("button", { name: "Drained" })).toBeVisible();
  await expect(sheet(page).getByRole("button", { name: "Invisible" })).toHaveCount(0);
});

test("unsafe words there open help, and never become a button", async ({ page, supabase }) => {
  await plus(page).click();
  await tap(page, "Tough");
  await tap(page, ADD);
  await sheet(page).getByLabel("Your own feeling").fill("I want to die");
  await tap(page, "Add");
  await expect(title(page).last()).toHaveText("You don't have to handle this alone.");
  await expect
    .poll(() => supabase.db.as(ANNA).query("select emotion, is_private from mood_checks"))
    .toEqual([{ emotion: null, is_private: true }]);
});

test("a long one says how far over it is, and the longest fits everywhere", async ({ page, supabase }) => {
  const fits = async () =>
    expect(
      await page.evaluate(() => [document.documentElement, ...document.querySelectorAll("dialog[open]")].every((e) => e.scrollWidth <= e.clientWidth)),
    ).toBe(true);
  await plus(page).click();
  await tap(page, "Tough");
  await tap(page, ADD);
  const word = sheet(page).getByLabel("Your own feeling");
  await word.fill("x".repeat(43));
  await expect(sheet(page)).toContainText("3 characters over");
  await expect(sheet(page).getByRole("button", { name: "Add", exact: true })).toBeDisabled();
  await word.fill("w".repeat(40));
  await tap(page, "Add");
  await tap(page, "Same");
  await expect(entries(page)).toContainText([`W${"w".repeat(39)}`]);
  await fits();
  await plus(page).click();
  await tap(page, "Tough");
  await expect(sheet(page).getByRole("button", { name: /^Www/ })).toBeVisible();
  await fits();
  await tap(page, "Close");
  await entries(page).getByRole("button").first().click();
  await expect(sheet(page).getByRole("radio", { name: /^Www/ })).toBeChecked();
  await fits();
  await tap(page, "Close");
  // Where it is said again: the day in "How I'm changing", and the line of an entry with words.
  await say(page, "He cut me off three times in the review and nobody let me finish.");
  await tap(page, "Change");
  await sheet(page).getByRole("radio", { name: /^Www/ }).click({ force: true });
  await tap(page, "That's right");
  await expect(sheet(page)).toContainText(/Www/);
  await fits();
  await tap(page, "Later");
  await wrote(supabase, { day: "2026-12-20", time: "11:00", note: "The day before" });
  await page.goto("/growth");
  await started(page);
  await expect(page.getByRole("region", { name: "How I'm changing" })).toContainText(/Www/);
  await fits();
});
