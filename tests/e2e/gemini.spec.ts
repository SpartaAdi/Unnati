import type { BrowserContext, Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { ANSWERS } from "../unit/coach/ask-samples";
import { comeBack, entries, say, sheet, tap, title } from "./box";
import { allow, gemini, region, startEvening } from "./coach";
import { expect, FAILED_REQUEST, started, test } from "./test";

const at = (time: string, day = "2026-12-21") => new Date(`${day}T${time}:00+05:30`);
const SUPABASE = "http://127.0.0.1:54329";
const ALLOW = "Let Gemini read my words?";
const COACH = { ...ANSWERS.evening, note: "[Person 1] can wait. Say one line early tomorrow." };
const evenings = (asked: { kind: string }[]) => asked.filter((a) => a.kind === "evening");

/** Every request that is not to his own database. */
function sentFrom(context: BrowserContext) {
  const sent: string[] = [];
  context.on("request", (r) => {
    if (!r.url().startsWith(SUPABASE)) sent.push(`${r.url()} ${r.postData() ?? ""}`);
  });
  return sent;
}
async function start(page: Page, time = "21:05") {
  await page.clock.install({ time: at(time) });
  await page.goto("/today");
  await started(page);
  await page.waitForLoadState("networkidle");
}
/** Past the day and the good thing, to the focus. */
async function skipOn(page: Page) {
  await tap(page, "Skip");
  await tap(page, "Skip");
}

test("without his yes nothing is asked, and tomorrow has a practice all the same", async ({ page, context, supabase }) => {
  const asked = await gemini(context);
  await start(page);
  await region(page, "Close the day").getByRole("button", { name: "Start" }).click();
  await expect(title(page)).toHaveText(ALLOW);
  await tap(page, "No, keep them here");
  await expect(title(page)).toHaveText("How was today?");
  await skipOn(page);
  await tap(page, "Close the day");
  await expect(sheet(page)).toBeHidden();
  await expect
    .poll(() => supabase.db.as(ANNA).query("select local_date::text d, practice, coach from daily_cards"))
    .toEqual([{ d: "2026-12-22", practice: "breaths", coach: null }]);
  expect(asked).toHaveLength(0);
});

test("the question never comes right after a hard moment", async ({ page }) => {
  await start(page, "20:50");
  await say(page, "They cut me off again");
  await tap(page, "Later");
  await page.clock.setSystemTime(at("21:02"));
  await page.clock.runFor(20_000);
  await region(page, "Close the day").getByRole("button", { name: "Start" }).click();
  await expect(title(page)).toHaveText("How was today?");
  // It doesn't come up under his fingers either.
  await page.clock.setSystemTime(at("21:10"));
  await page.clock.runFor(20_000);
  await expect(title(page)).toHaveText("How was today?");
  await tap(page, "Close");
  await region(page, "Close the day").getByRole("button", { name: "Start" }).click();
  await expect(title(page)).toHaveText(ALLOW);
});

test("the evening reads his days with names hidden, and tomorrow is ready in the morning", async ({ page, context, supabase }) => {
  await allow(supabase);
  const sent = sentFrom(context);
  const asked = await gemini(context, (body) => (body.kind === "evening" ? { json: COACH } : {}));
  await start(page, "14:20");
  await say(page, "Vikram cut me off in the review");
  await tap(page, "Later");
  await expect(entries(page)).toHaveCount(1);
  expect(evenings(asked)).toHaveLength(0); // not during the day
  await page.clock.setSystemTime(at("21:05"));
  await page.clock.runFor(20_000);
  await startEvening(page);
  await sheet(page).getByRole("textbox").fill("Slept a little and played with my son");
  await tap(page, "Good");
  await expect(title(page)).toHaveText("One good thing");
  await expect.poll(() => evenings(asked).length).toBe(1);
  expect(evenings(asked)[0]).toMatchObject({
    lines: [
      { when: "today, night", side: "good", text: "Slept a little and played with my son" },
      { when: "today, afternoon", side: "tough", text: "[Person 1] cut me off in the review" },
    ],
  });
  await sheet(page).getByRole("textbox").fill("Marigolds on the balcony");
  await tap(page, "Save");
  // His own box keeps the app's focus. Gemini's is one tap away.
  await expect(sheet(page).getByLabel("Your 1 focus")).not.toHaveValue(COACH.focus);
  await tap(page, COACH.focus);
  await expect(sheet(page).getByLabel("Your 1 focus")).toHaveValue(COACH.focus);
  await tap(page, "Close the day");
  await expect
    .poll(() => supabase.db.as(ANNA).query("select focus, practice, coach->>'note' note, jsonb_array_length(coach->'read') n from daily_cards where local_date = '2026-12-22'"))
    .toEqual([{ focus: COACH.focus, practice: COACH.practice, note: "Vikram can wait. Say one line early tomorrow.", n: 2 }]);
  expect(evenings(asked)).toHaveLength(1);
  for (const word of ["Vikram", "Marigolds", "2026-12-21"]) expect(sent.join("\n")).not.toContain(word);

  await page.clock.setSystemTime(at("08:00", "2026-12-22"));
  await page.clock.runFor(20_000);
  const morning = region(page, "Good morning");
  await expect(morning).toContainText("Vikram can wait. Say one line early tomorrow.");
  await expect(morning).toContainText("Frustrated: drop your shoulders before you answer.");
  await expect(morning).toContainText(COACH.remember);
  await expect(morning).toContainText("From 2 entries yesterday.");
});

test("a late answer lands by itself and leaves his focus alone", async ({ page, context, supabase }) => {
  await allow(supabase);
  let answer = () => {};
  const late = new Promise<void>((done) => (answer = done));
  const asked = await gemini(context, (body) => (body.kind === "evening" ? { after: late } : {}));
  await start(page);
  await say(page, "They cut me off again");
  await tap(page, "Later");
  await startEvening(page);
  await skipOn(page);
  await expect.poll(() => evenings(asked).length).toBe(1);
  await sheet(page).getByLabel("Your 1 focus").fill("Leave at six");
  await tap(page, "Close the day");
  await expect(sheet(page)).toBeHidden();
  answer();
  await expect
    .poll(() => supabase.db.as(ANNA).query("select focus, practice, coach->>'focus' c from daily_cards where local_date = '2026-12-22'"))
    .toEqual([{ focus: "Leave at six", practice: "breaths", c: ANSWERS.evening.focus }]);
});

test("nothing lands from an entry that is deleted meanwhile", async ({ page, context, supabase }) => {
  await allow(supabase);
  let answer = () => {};
  const late = new Promise<void>((done) => (answer = done));
  const asked = await gemini(context, (body) => (body.kind === "evening" ? { after: late } : {}));
  await start(page);
  await say(page, "They cut me off again");
  await tap(page, "Later");
  await startEvening(page);
  await skipOn(page);
  await expect.poll(() => evenings(asked).length).toBe(1);
  await tap(page, "Close the day");
  await entries(page).first().getByRole("button").first().click();
  await tap(page, "Delete");
  await tap(page, /^(Yes, delete|Delete)/);
  await expect(entries(page)).toHaveCount(0);
  answer();
  await page.waitForLoadState("networkidle");
  await page.clock.runFor(2_000);
  await comeBack(page);
  await page.waitForLoadState("networkidle");
  expect(await supabase.db.as(ANNA).query("select coach from daily_cards where local_date = '2026-12-22'")).toEqual([{ coach: null }]);
});

test("the evening asks about the practice once, and Not today is an answer", async ({ page, supabase }) => {
  await allow(supabase);
  await start(page);
  await startEvening(page);
  await expect(sheet(page)).toContainText("Two slow breaths before you reply.");
  await tap(page, "Not today");
  await expect(sheet(page).getByRole("button", { name: "Not today" })).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() => supabase.db.as(ANNA).query("select local_date::text d, practice, practice_done done from daily_cards"))
    .toEqual([{ d: "2026-12-21", practice: "breaths", done: false }]);
  await tap(page, "Close");
  await startEvening(page);
  await expect(sheet(page).getByRole("button", { name: "Not today" })).toHaveCount(0);
});

test("closing on both devices leaves one card", async ({ page, context, supabase, otherDevice }) => {
  await allow(supabase);
  await gemini(context);
  const other = await otherDevice();
  await gemini(other.context());
  await start(page);
  await start(other);
  for (const p of [page, other]) {
    await startEvening(p);
    await skipOn(p);
  }
  for (const p of [page, other]) {
    await tap(p, "Close the day");
    await expect(sheet(p)).toBeHidden();
  }
  await expect.poll(() => supabase.db.as(ANNA).query("select local_date::text d from daily_cards")).toEqual([{ d: "2026-12-22" }]);
  await expect.poll(() => supabase.db.as(ANNA).query("select local_date::text d from evenings")).toEqual([{ d: "2026-12-21" }]);
});

test("unsafe words mean no request at all", async ({ page, context, supabase }) => {
  await allow(supabase);
  const asked = await gemini(context);
  await start(page);
  await say(page, "I want to end my life");
  await expect(title(page)).toHaveText("You don't have to handle this alone.");
  await tap(page, "Done");
  await region(page, "Close the day").getByRole("button", { name: "Start" }).click();
  await expect(sheet(page).getByRole("button", { name: "Did it" })).toHaveCount(0);
  await skipOn(page);
  await tap(page, "Close the day");
  await expect(sheet(page)).toBeHidden();
  expect(asked).toHaveLength(0);
});

test.describe("when Gemini is down", () => {
  test.use({ expectedErrors: [FAILED_REQUEST] });
  test("the evening goes on, with the app's own focus", async ({ page, context, supabase }) => {
    await allow(supabase);
    const asked = await gemini(context, () => ({ status: 502, json: { error: "No answer" } }));
    await start(page);
    await say(page, "They cut me off again");
    await tap(page, "Later");
    await startEvening(page);
    await skipOn(page);
    await expect.poll(() => evenings(asked).length).toBe(1);
    await tap(page, "Close the day");
    await expect(sheet(page)).toBeHidden();
    await expect
      .poll(() => supabase.db.as(ANNA).query("select focus is not null f, practice is not null p, coach from daily_cards"))
      .toEqual([{ f: true, p: true, coach: null }]);
  });
  test("the old address is gone", async ({ page }) => {
    await start(page);
    expect((await page.request.post("/api/note", { data: {} })).status()).toBe(404);
  });
});
