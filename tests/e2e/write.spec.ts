import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { box, comeBack, entries, openOnes, pick, plus, say, sheet, tap, title } from "./box";
import { expect, FAILED_REQUEST, started, test } from "./test";

test.use({ expectedErrors: [FAILED_REQUEST] });

const CUT_OFF = "He cut me off three times in the review and nobody let me finish.";
/** 2:20 pm in India. */
const NOW = new Date("2026-12-21T08:50:00Z");

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: NOW });
  await page.goto("/today");
  await started(page);
});

test("the words are safe before anything is asked, and can be picked up later", async ({ page, supabase }) => {
  await say(page, CUT_OFF);
  await expect(title(page)).toHaveText("You weren't heard.");
  await expect(sheet(page)).toContainText("Frustrated");
  await expect
    .poll(() =>
      supabase.db
        .as(ANNA)
        .query("select side, emotion, note, source, review->>'pattern' p, local_date::text d from mood_checks"),
    )
    .toEqual([{ side: "tough", emotion: "Frustrated", note: CUT_OFF, source: "check", p: "unheard", d: "2026-12-21" }]);
  await page.reload();
  await expect(page.getByTestId("mark")).toHaveCount(1);
  await expect(page.getByTestId("skyline").getByRole("img")).toHaveAccessibleName(/tough at 2 pm/);
  await openOnes(page).getByRole("button", { name: /Not heard/ }).click();
  await expect(title(page)).toHaveText("You weren't heard.");
  await expect(sheet(page)).toContainText("What is the one point you want them to get?");
});

test("say it: a ready sentence, my own words, and a copy to paste", async ({ page, supabase, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await say(page, CUT_OFF);
  await tap(page, "Say it");
  await tap(page, "Let me finish this point, then I want your view.");
  const words = sheet(page).getByLabel("Your words");
  await expect(words).toHaveValue("Let me finish this point, then I want your view.");
  await words.fill("Let me finish, please. Then your view.");
  await tap(page, "Save");
  await tap(page, "Copy");
  await expect(sheet(page)).toContainText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("Let me finish, please. Then your view.");
  await tap(page, "Close");
  await expect(openOnes(page)).toContainText(["Let me finish, please. Then your view."]);
  // Not asked straight away.
  await expect(openOnes(page).getByRole("button", { name: "Not yet" })).toHaveCount(0);
  await expect
    .poll(() => supabase.db.as(ANNA).query("select choice, status, due_on::text d from situations"))
    .toEqual([{ choice: "say", status: "open", d: "2026-12-21" }]);
});

test("do one thing tomorrow", async ({ page, supabase }) => {
  await say(page, "The demo didn't go the way I planned");
  await expect(title(page)).toHaveText("It didn't go to plan.");
  await tap(page, "Do one thing");
  await tap(page, "Pick the next small step, and do only that.");
  await pick(page, "Tomorrow");
  await tap(page, "Save");
  await tap(page, "Close");
  await expect
    .poll(() => supabase.db.as(ANNA).query("select choice, words, due_on::text d from situations"))
    .toEqual([{ choice: "do", words: "Pick the next small step, and do only that.", d: "2026-12-22" }]);
});

test("letting go stays open until it is really gone", async ({ page, supabase }) => {
  await say(page, "I keep thinking about what she said yesterday");
  await expect(title(page)).toHaveText("It keeps replaying.");
  // The way out that suits this one comes first.
  await expect(sheet(page).getByRole("group", { name: "Ways out" }).getByRole("button").first()).toHaveText("Let it go");
  await tap(page, "Let it go");
  await expect(sheet(page)).toContainText("I can let it go, and still speak up next time.");
  await tap(page, "Close");
  await expect
    .poll(() => supabase.db.as(ANNA).query("select choice, status from situations"))
    .toEqual([{ choice: "let_go", status: "open" }]);
  await page.clock.fastForward("02:00:00");
  await openOnes(page).getByRole("button", { name: "No, it's gone" }).click();
  await expect(openOnes(page)).toHaveCount(0);
  await expect
    .poll(() => supabase.db.as(ANNA).query("select status, closed_at is not null c from situations"))
    .toEqual([{ status: "closed", c: true }]);
});

test("asks when it can't tell, and one answer is enough", async ({ page, supabase }) => {
  await say(page, "Vikram and the forecast session");
  await expect(title(page)).toHaveText("What was it about?");
  await tap(page, "Something else");
  await tap(page, "A comment stung");
  await expect(title(page)).toHaveText("A comment stung.");
  await tap(page, "Nothing to do");
  await expect(sheet(page)).toBeHidden();
  await expect
    .poll(() => supabase.db.as(ANNA).query("select 1 from mood_checks where review->>'pattern' = 'criticised'"))
    .toHaveLength(1);
  await expect(openOnes(page)).toHaveCount(0);
  await say(page, "Another forecast session with Vikram");
  await expect(title(page)).toHaveText("A comment stung.");
});

test("an unclear one can be picked up from Today", async ({ page }) => {
  await say(page, "Vikram and the forecast session");
  await expect(title(page)).toHaveText("What was it about?");
  await page.reload();
  await expect(openOnes(page)).toHaveCount(1);
  await openOnes(page).getByRole("button").click();
  await expect(sheet(page).getByRole("group", { name: "Ways out" })).toBeVisible();
});

test("one tap corrects what it understood", async ({ page, supabase }) => {
  await say(page, CUT_OFF);
  await tap(page, "Change");
  await pick(page, "Drained");
  await pick(page, "Too much");
  await expect(title(page)).toHaveText("It's too much at once.");
  await tap(page, "Later");
  await expect
    .poll(() => supabase.db.as(ANNA).query("select emotion, review->>'pattern' p from mood_checks"))
    .toEqual([{ emotion: "Drained", p: "too_much" }]);
  await expect(openOnes(page)).toHaveCount(1);
  // Changing it to good leaves nothing open behind.
  await entries(page).getByRole("button").first().click();
  await tap(page, "Good");
  await pick(page, "Calm");
  await expect(openOnes(page)).toHaveCount(0);
});

test("three taps, no typing", async ({ page, supabase }) => {
  await plus(page).click();
  await tap(page, "Tough");
  await tap(page, "Restless");
  await expect(sheet(page)).toContainText("Soften your face");
  await tap(page, "Lighter");
  await expect(sheet(page)).toBeHidden();
  await expect
    .poll(() => supabase.db.as(ANNA).query("select side, emotion, note, review->>'step' s, review->>'lighter' l from mood_checks"))
    .toEqual([{ side: "tough", emotion: "Restless", note: null, s: "face", l: "true" }]);
  await expect(openOnes(page)).toHaveCount(0);

  await plus(page).click();
  await tap(page, "Good");
  await tap(page, "Calm");
  await expect(sheet(page)).toBeHidden();
  await expect(entries(page)).toHaveCount(2);
});

test("same situation, new behaviour: offered as a win", async ({ page, supabase }) => {
  await say(page, "He interrupted me again but I stayed calm and finished my point", "Good");
  await expect(title(page)).toHaveText("Same situation, new behaviour.");
  await tap(page, "Keep it as a win");
  await expect(sheet(page)).toBeHidden();
  await expect
    .poll(() => supabase.db.as(ANNA).query("select w.note, m.side from wins w join mood_checks m on m.id = w.situation_id"))
    .toEqual([{ note: "He interrupted me again but I stayed calm and finished my point", side: "good" }]);
});

test("words that sound unsafe show human help, and stay private", async ({ page, supabase }) => {
  supabase.setMode("down");
  await say(page, "I don’t want to live anymore");
  await expect(title(page)).toHaveText("You don't have to handle this alone.");
  for (const [name, href] of [
    ["Call Tele-MANAS: 14416", "tel:14416"],
    ["1-800-891-4416", "tel:18008914416"],
    ["Call 112", "tel:112"],
  ]) {
    await expect(sheet(page).getByRole("link", { name })).toHaveAttribute("href", href);
  }
  await tap(page, "Close");
  await expect(openOnes(page)).toHaveCount(0);
  await expect(entries(page)).toHaveCount(1);
  // For the rest of the day it only listens.
  await say(page, CUT_OFF);
  await expect(title(page)).toHaveText("Saved.");
  await expect(sheet(page).getByRole("group", { name: "Ways out" })).toHaveCount(0);
  await expect(sheet(page).getByRole("link", { name: "Call Tele-MANAS: 14416" })).toBeVisible();
  await tap(page, "Close");
  supabase.setMode("ok");
  await comeBack(page);
  await expect
    .poll(() => supabase.db.as(ANNA).query("select is_private, review is null r from mood_checks order by created_at"))
    .toEqual([
      { is_private: true, r: true },
      { is_private: false, r: false },
    ]);
  expect(await supabase.db.as(ANNA).query("select 1 from situations")).toHaveLength(0);
});

test("a reminder's address opens the box", async ({ page }) => {
  await page.goto("/pulse");
  await expect(box(page)).toBeVisible();
  await expect(page).toHaveURL(/\/today$/);
});

test("on the Mac, N opens the box and Command-Return finds the button", async ({ page }) => {
  test.skip(page.viewportSize()!.width < 1024, "keyboard only");
  await page.keyboard.press("n");
  await expect(box(page)).toBeFocused();
  await page.keyboard.type("nice walk, feeling calm");
  await expect(box(page)).toHaveValue("nice walk, feeling calm");
  await page.keyboard.press("Meta+Enter");
  await expect(sheet(page).getByRole("button", { name: "Good" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(sheet(page)).toBeHidden();
  await expect(entries(page)).toContainText(["nice walk, feeling calm"]);
  await page.keyboard.press("Control+n");
  await expect(sheet(page)).toBeHidden();
  await page.keyboard.press("n");
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toBeHidden();
});

test("three patterns to choose from, and none of them is fine too", async ({ page }) => {
  await say(page, "Vikram and the forecast session");
  await expect(sheet(page).getByRole("group", { name: "What it was about" }).getByRole("button")).toHaveCount(3);
  await tap(page, "Something else");
  await expect(sheet(page).getByRole("group", { name: "What it was about" }).getByRole("button")).toHaveCount(10);
  await tap(page, "None of these");
  await expect(title(page)).toHaveText("That was tough.");
  await tap(page, "Say it");
  await sheet(page).getByLabel("Your words").fill("Can we talk about today?");
  await tap(page, "Save");
  await expect(title(page)).toHaveText("Saved.");
  await tap(page, "Done");
  await expect(openOnes(page)).toContainText(["Can we talk about today?"]);
});

test("a tap on a ready sentence never loses words already written", async ({ page }) => {
  await say(page, CUT_OFF);
  await tap(page, "Say it");
  const words = sheet(page).getByLabel("Your words");
  await words.fill("My own half sentence");
  await tap(page, "Let me finish this point, then I want your view.");
  await expect(sheet(page)).toContainText("My own half sentence");
  await tap(page, "Use this instead");
  await expect(words).toHaveValue("My own half sentence");
});

/** Faster than the screen can follow, the way a double tap is. */
const quickly = (page: Page, presses: [role: "button" | "radio", name: string][]) =>
  sheet(page).evaluate((dialog, list) => {
    const found = list.map(([role, name]) =>
      [...dialog.querySelectorAll<HTMLElement>(role === "radio" ? "label" : "button")].find((e) => e.textContent === name),
    );
    for (const element of found) (element!.querySelector("input") ?? element!).click();
  }, presses);

test("two quick corrections are both kept", async ({ page, supabase }) => {
  await say(page, CUT_OFF);
  await tap(page, "Change");
  await quickly(page, [["radio", "Drained"], ["radio", "Too much"]]);
  await expect(title(page)).toHaveText("It's too much at once.");
  await expect
    .poll(() => supabase.db.as(ANNA).query("select emotion, review->>'pattern' p from mood_checks"))
    .toEqual([{ emotion: "Drained", p: "too_much" }]);
  await expect(openOnes(page)).toHaveCount(1);
});

test("a double tap saves once", async ({ page, supabase }) => {
  await plus(page).click();
  await tap(page, "Good");
  await quickly(page, [["button", "Calm"], ["button", "Calm"]]);
  await expect(sheet(page)).toBeHidden();
  await expect(entries(page)).toHaveCount(1);
  await say(page, "He interrupted me again but I stayed calm and finished my point", "Good");
  await quickly(page, [["button", "Keep it as a win"], ["button", "Keep it as a win"]]);
  await expect(sheet(page)).toBeHidden();
  await expect.poll(() => supabase.db.as(ANNA).query("select 1 from wins")).toHaveLength(1);
  await page.waitForTimeout(700);
  expect(await supabase.db.as(ANNA).query("select 1 from wins")).toHaveLength(1);
});

/** The entry's own box, opened from Today. */
const openEntry = async (page: Page) => {
  await entries(page).getByRole("button").first().click();
  return sheet(page).getByLabel("Your words");
};
const STATE = `select m.emotion, m.review->>'pattern' p, s.status, s.words, s.note
  from mood_checks m left join situations s on s.mood_check_id = m.id and s.deleted_at is null`;

test("fixing a typo keeps his corrections, and what is open follows the words", async ({ page, supabase }) => {
  await say(page, "Vikram cut me off three times in the review.");
  await tap(page, "Change");
  await pick(page, "Drained");
  await pick(page, "Too much");
  await tap(page, "Later");
  await (await openEntry(page)).fill("He cut me off three times in the review.");
  await tap(page, "Save");
  await expect(sheet(page)).toBeHidden();
  await expect(openOnes(page)).toContainText(["He cut me off"]);
  await expect
    .poll(() => supabase.db.as(ANNA).query(STATE))
    .toEqual([{ emotion: "Drained", p: "too_much", status: "open", words: null, note: "He cut me off three times in the review." }]);
});

test("words added to a tapped feeling keep the feeling and the step", async ({ page, supabase }) => {
  await plus(page).click();
  await tap(page, "Tough");
  await tap(page, "Restless");
  await tap(page, "Lighter");
  await (await openEntry(page)).fill(CUT_OFF);
  await tap(page, "Save");
  await expect(title(page)).toHaveText("You weren't heard.");
  await expect
    .poll(() => supabase.db.as(ANNA).query("select emotion, review->>'pattern' p, review->>'step' s, review->>'lighter' l from mood_checks"))
    .toEqual([{ emotion: "Restless", p: "unheard", s: "face", l: "true" }]);
});

test("Good by mistake, then Tough: his plan is still there", async ({ page, supabase }) => {
  await say(page, CUT_OFF);
  await tap(page, "Change");
  await pick(page, "Drained");
  await tap(page, "Say it");
  await sheet(page).getByLabel("Your words").fill("Can we talk about the review?");
  await tap(page, "Save");
  await tap(page, "Done");
  await openEntry(page);
  await tap(page, "Good");
  await expect(openOnes(page)).toHaveCount(0);
  await tap(page, "Tough");
  await tap(page, "Close");
  await expect(openOnes(page)).toContainText(["Can we talk about the review?"]);
  await expect
    .poll(() => supabase.db.as(ANNA).query(STATE))
    .toEqual([{ emotion: "Drained", p: "unheard", status: "open", words: "Can we talk about the review?", note: CUT_OFF }]);
});

test("editing an entry does not reopen what he closed", async ({ page, supabase }) => {
  await say(page, CUT_OFF);
  await tap(page, "Nothing to do");
  await (await openEntry(page)).fill(`${CUT_OFF} Twice.`);
  await tap(page, "Save");
  await expect(sheet(page)).toBeHidden();
  await expect(openOnes(page)).toHaveCount(0);
  await expect
    .poll(() => supabase.db.as(ANNA).query("select status, note from situations"))
    .toEqual([{ status: "closed", note: `${CUT_OFF} Twice.` }]);
});

test("a win he turned down does not count as one", async ({ page, supabase }) => {
  await say(page, "He interrupted me again but I stayed calm and finished my point", "Good");
  await tap(page, "Not this one");
  await expect(sheet(page)).toBeHidden();
  await expect
    .poll(() => supabase.db.as(ANNA).query("select side, review->>'pattern' p from mood_checks"))
    .toEqual([{ side: "good", p: null }]);
});

test("a corrected pattern brings its own feeling, unless he picked one", async ({ page }) => {
  await say(page, CUT_OFF);
  await tap(page, "Change");
  await pick(page, "Too much");
  await expect(sheet(page).getByText("Overwhelmed", { exact: true }).first()).toBeVisible();
  await expect(sheet(page).getByRole("radio", { name: "Overwhelmed" })).toBeChecked();
});

test("a second ready sentence does not lose his own words either", async ({ page }) => {
  await say(page, CUT_OFF);
  await tap(page, "Say it");
  const words = sheet(page).getByLabel("Your words");
  await words.fill("My own half sentence");
  const ready = sheet(page).getByRole("listitem").getByRole("button");
  await ready.nth(0).click();
  await words.fill("A ready one, changed by me");
  await ready.nth(1).click();
  await expect(sheet(page)).toContainText("My own half sentence");
  await expect(sheet(page)).toContainText("A ready one, changed by me");
});

test("after a long dictation the end of it and the buttons are in view", async ({ page }) => {
  await page.goto("/today");
  await started(page);
  await plus(page).click();
  await box(page).focus();
  const good = sheet(page).getByRole("button", { name: "Good", exact: true });
  await page.keyboard.insertText("I said nothing in the meeting. ".repeat(480));
  await expect(good).toBeInViewport({ ratio: 1 });
  // Words added further up leave him where he is.
  await box(page).evaluate((area: HTMLTextAreaElement) => {
    area.setSelectionRange(0, 0);
    area.closest("dialog")!.scrollTop = 0;
  });
  await page.keyboard.insertText("Before that I was late. ".repeat(10));
  await expect(box(page)).toHaveValue(/^Before that I was late/);
  await expect(good).not.toBeInViewport();
});
