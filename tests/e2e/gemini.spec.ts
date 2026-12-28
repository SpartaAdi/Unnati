import type { BrowserContext, Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { ANSWERS } from "../unit/coach/ask-samples";
import { comeBack, entries, say, sheet, tap, title } from "./box";
import { allow, gemini, nobody, ownTask, region, startEvening } from "./coach";
import { expect, FAILED_REQUEST, started, test } from "./test";

const at = (time: string, day = "2026-12-21") => new Date(`${day}T${time}:00+05:30`);
const SUPABASE = "http://127.0.0.1:54329";
const COACH = { ...ANSWERS.evening, note: "Vikram can wait. Say one line early tomorrow." };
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

test("when nobody answers nothing is asked, and tomorrow has one thing to do all the same", async ({ page, context, supabase }) => {
  await nobody(supabase);
  const asked = await gemini(context);
  await start(page);
  await region(page, "Close the day").getByRole("button", { name: "Start" }).click();
  await expect(title(page)).toHaveText("How was today?");
  await skipOn(page);
  await tap(page, "Close the day");
  await expect(sheet(page)).toBeHidden();
  await expect
    .poll(() => supabase.db.as(ANNA).query("select local_date::text d from evenings"))
    .toEqual([{ d: "2026-12-21" }]);
  // Left as it is, the task is the app's, so a better one can still come. Nothing is saved for it.
  expect(await supabase.db.as(ANNA).query("select 1 from daily_cards")).toEqual([]);
  await page.clock.setSystemTime(at("08:00", "2026-12-22"));
  await page.clock.runFor(20_000);
  await expect(region(page, "Good morning")).toContainText(ownTask("2026-12-22").full);
  expect(asked).toHaveLength(0);
});

test("the evening reads his days as he wrote them, and tomorrow is ready in the morning", async ({ page, context, supabase }) => {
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
      { when: "today, afternoon", side: "tough", text: "Vikram cut me off in the review" },
    ],
  });
  await sheet(page).getByRole("textbox").fill("Marigolds on the balcony");
  await tap(page, "Save");
  // The advice was here in time, so it stands in the box. He leaves it as it is.
  await expect(sheet(page).getByLabel("One thing to do")).toHaveValue(COACH.focus);
  await expect(sheet(page)).toContainText(COACH.remember!);
  await tap(page, "Close the day");
  await expect
    .poll(() => supabase.db.as(ANNA).query("select focus, coach->>'focus' c, coach->>'small' small, coach->>'note' note, jsonb_array_length(coach->'read') n from daily_cards where local_date = '2026-12-22'"))
    .toEqual([{ focus: null, c: COACH.focus, small: COACH.small, note: "Vikram can wait. Say one line early tomorrow.", n: 2 }]);
  expect(evenings(asked)).toHaveLength(1);
  for (const word of ["Marigolds", "2026-12-21"]) expect(sent.join("\n")).not.toContain(word);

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
  await sheet(page).getByLabel("One thing to do").fill("Leave at six");
  await tap(page, "Close the day");
  await expect(sheet(page)).toBeHidden();
  answer();
  await expect
    .poll(() => supabase.db.as(ANNA).query("select focus, coach->>'focus' c from daily_cards where local_date = '2026-12-22'"))
    .toEqual([{ focus: "Leave at six", c: ANSWERS.evening.focus }]);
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
  expect(await supabase.db.as(ANNA).query("select 1 from daily_cards where coach is not null")).toEqual([]);
});

test("the evening asks about the one thing once, and Not today is an answer", async ({ page, supabase }) => {
  await allow(supabase);
  await start(page);
  await startEvening(page);
  const task = ownTask("2026-12-21");
  await expect(sheet(page)).toContainText(task.full);
  await tap(page, "Not today");
  await expect(sheet(page).getByRole("button", { name: "Not today" })).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() => supabase.db.as(ANNA).query("select local_date::text d, focus, task_done done from daily_cards"))
    .toEqual([{ d: "2026-12-21", focus: task.full, done: "no" }]);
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
  for (const [i, p] of [page, other].entries()) {
    await sheet(p).getByLabel("One thing to do").fill(`I leave at ${i + 5}.`);
    await tap(p, "Close the day");
    await expect(sheet(p)).toBeHidden();
  }
  await expect.poll(() => supabase.db.as(ANNA).query("select local_date::text d, focus from daily_cards")).toEqual([{ d: "2026-12-22", focus: expect.stringMatching(/^I leave at [56]\.$/) }]);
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

test.describe("when the AI is down", () => {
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
      .poll(() => supabase.db.as(ANNA).query("select local_date::text d from evenings"))
      .toEqual([{ d: "2026-12-21" }]);
    await page.clock.setSystemTime(at("08:00", "2026-12-22"));
    await page.clock.runFor(20_000);
    await expect(region(page, "Good morning")).toContainText(ownTask("2026-12-22", "unheard").full);
  });
  test("the old address is gone", async ({ page }) => {
    await start(page);
    expect((await page.request.post("/api/note", { data: {} })).status()).toBe(404);
  });
});
