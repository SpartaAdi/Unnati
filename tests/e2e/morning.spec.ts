import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { ANSWERS } from "../unit/coach/ask-samples";
import { tap, title } from "./box";
import { allow, type Body, gemini, nobody, region, settings, type Supabase, wrote } from "./coach";
import { expect, FAILED_REQUEST, started, test } from "./test";

const TODAY = "2026-12-22";
const at = (time: string, day = TODAY) => new Date(`${day}T${time}:00+05:30`);
const YES = "2026-12-01T03:30:00Z";
const evenings = (asked: { kind: string }[]) => asked.filter((a) => a.kind === "evening") as unknown as { lines: { when: string; text: string }[] }[];
const READING = "Reading your last days…";
const morning = (page: Page) => region(page, "Good morning");

async function open(page: Page, time = "10:00") {
  await page.clock.install({ time: at(time) });
  await page.goto("/today");
  await started(page);
}

test("after a skipped evening, the card is made from his days when he opens the app", async ({ page, context, supabase }) => {
  await allow(supabase, YES);
  await wrote(supabase, { day: "2026-12-12", time: "15:00", note: "Money was tight", pattern: "worried" });
  await wrote(supabase, { day: "2026-12-21", time: "15:00", note: "They cut me off again", pattern: "unheard" });
  await wrote(supabase, { day: "2026-12-21", time: "18:30", note: "Dinner was calm", side: "good" });
  const asked = await gemini(context);
  await open(page);
  await expect(morning(page)).toContainText(ANSWERS.evening.focus);
  const answer = ANSWERS.evening as { feel: string; remember: string; note: string };
  for (const text of [answer.feel, answer.remember, answer.note]) await expect(morning(page)).toContainText(text);
  await expect(morning(page)).toContainText("From 2 entries yesterday and 1 in the two weeks before. The newest count most.");
  expect(evenings(asked)).toHaveLength(1);
  expect(evenings(asked)[0].lines.map((l) => [l.when, l.text])).toEqual([
    ["today, evening", "Dinner was calm"],
    ["today, afternoon", "They cut me off again"],
    ["9 days ago, afternoon", "Money was tight"],
  ]);
  await expect
    .poll(() => supabase.db.as(ANNA).query("select local_date::text d, coach->>'focus' f, practice from daily_cards"))
    .toEqual([{ d: TODAY, f: ANSWERS.evening.focus, practice: ANSWERS.evening.practice }]);
  await page.reload();
  await expect(morning(page)).toContainText(ANSWERS.evening.focus);
  await page.waitForLoadState("networkidle");
  expect(evenings(asked)).toHaveLength(1);
});

test("a slow answer is not waited for, and never changes the card he is reading", async ({ page, context, supabase }) => {
  await allow(supabase, YES);
  await wrote(supabase, { day: "2026-12-21", time: "15:00", note: "They cut me off again", pattern: "unheard" });
  let answer = () => {};
  const late = new Promise<void>((done) => (answer = done));
  const asked = await gemini(context, () => ({ after: late }));
  await open(page);
  await expect(morning(page)).toContainText(READING);
  await expect.poll(() => evenings(asked).length).toBe(1);
  await page.clock.runFor(10_100);
  await expect(morning(page)).toContainText("let me finish this point");
  await expect(morning(page)).not.toContainText(READING);
  answer();
  await expect
    .poll(() => supabase.db.as(ANNA).query("select coach->>'focus' f from daily_cards"))
    .toEqual([{ f: ANSWERS.evening.focus }]);
  await expect(morning(page)).toContainText("let me finish this point");
  await morning(page).getByRole("button", { name: "Done" }).click();
  await expect(region(page, "For today")).toContainText(ANSWERS.evening.focus);
});

test("an answer that comes while he is in Growth is on the card when he gets to it", async ({ page, context, supabase }) => {
  await allow(supabase, YES);
  await wrote(supabase, { day: "2026-12-21", time: "15:00", note: "They cut me off again", pattern: "unheard" });
  let answer = () => {};
  const late = new Promise<void>((done) => (answer = done));
  const asked = await gemini(context, () => ({ after: late }));
  await page.clock.install({ time: at("10:00") });
  await page.goto("/growth");
  await started(page);
  await expect.poll(() => evenings(asked).length).toBe(1);
  await page.clock.runFor(10_100);
  answer();
  await expect.poll(() => supabase.db.as(ANNA).query("select 1 from daily_cards where coach is not null")).toHaveLength(1);
  await page.getByRole("link", { name: "Today" }).filter({ visible: true }).click();
  await expect(morning(page)).toContainText(ANSWERS.evening.focus);
});

test("what he wrote after closing the day is read too", async ({ page, context, supabase }) => {
  await allow(supabase, YES);
  const id = await wrote(supabase, { day: "2026-12-21", time: "15:00", note: "They cut me off again", pattern: "unheard" });
  const old = { ...ANSWERS.evening, focus: "Made before the last entry", read: [id] };
  await supabase.db
    .as(ANNA)
    .query("insert into daily_cards (id, local_date, coach, practice) values (gen_random_uuid(), $1, $2, 'walk')", [TODAY, JSON.stringify(old)]);
  const asked = await gemini(context);
  await open(page, "09:00");
  await expect(morning(page)).toContainText("Made before the last entry");
  await page.waitForLoadState("networkidle");
  expect(evenings(asked)).toHaveLength(0);

  await wrote(supabase, { day: "2026-12-21", time: "23:40", note: "Can't sleep, it keeps replaying", pattern: "replaying" });
  await page.reload();
  await expect(morning(page)).toContainText(ANSWERS.evening.focus);
  expect(evenings(asked)).toHaveLength(1);
});

test("when nobody answers there is no waiting and no request", async ({ page, context, supabase }) => {
  await nobody(supabase);
  await wrote(supabase, { day: "2026-12-21", time: "15:00", note: "They cut me off again", pattern: "unheard" });
  const asked = await gemini(context);
  await open(page);
  await expect(morning(page)).toContainText("let me finish this point");
  await expect(morning(page)).toContainText("From 1 entry yesterday.");
  await page.waitForLoadState("networkidle");
  expect(asked).toHaveLength(0);
});

test.describe("when the AI is down", () => {
  test.use({ expectedErrors: [FAILED_REQUEST] });
  test("the app's own card is there at once, and it does not ask again right away", async ({ page, context, supabase }) => {
    await allow(supabase, YES);
    await wrote(supabase, { day: "2026-12-21", time: "15:00", note: "They cut me off again", pattern: "unheard" });
    let works = false;
    const asked = await gemini(context, () => (works ? {} : { status: 502, json: { error: "No answer" } }));
    await open(page);
    await expect(morning(page)).toContainText("let me finish this point");
    await page.reload();
    await expect(morning(page)).toContainText("let me finish this point");
    await page.waitForLoadState("networkidle");
    expect(evenings(asked)).toHaveLength(1);
    works = true;
    await page.clock.setSystemTime(at("10:11"));
    await page.reload();
    await expect(morning(page)).toContainText(ANSWERS.evening.focus);
    expect(evenings(asked)).toHaveLength(2);
  });
});

test("once he has read it, nothing more is asked", async ({ page, context, supabase }) => {
  await allow(supabase, YES);
  const asked = await gemini(context);
  await open(page, "08:00");
  await supabase.db
    .as(ANNA)
    .query("insert into daily_cards (id, local_date, done_at) values (gen_random_uuid(), $1, '2026-12-22T02:30:00Z')", [TODAY]);
  await wrote(supabase, { day: "2026-12-21", time: "15:00", note: "They cut me off again", pattern: "unheard" });
  await page.reload();
  await expect(region(page, "For today")).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(evenings(asked)).toHaveLength(0);
});

test("the evening's Remember does not change while he looks at it", async ({ page, context, supabase }) => {
  await allow(supabase, YES);
  await wrote(supabase, { day: TODAY, time: "15:00", note: "They cut me off again", pattern: "unheard" });
  let answer = () => {};
  const late = new Promise<void>((done) => (answer = done));
  await gemini(context, () => ({ after: late }));
  await open(page, "21:05");
  await region(page, "Close the day").getByRole("button", { name: "Start" }).click();
  await tap(page, "Skip");
  await tap(page, "Skip");
  await expect(title(page)).toHaveText("Tomorrow");
  const own = "My job is to be clear. They can decide.";
  await expect(page.getByRole("dialog")).toContainText(own);
  answer();
  await expect.poll(() => supabase.db.as(ANNA).query("select 1 from daily_cards where coach is not null")).toHaveLength(1);
  await expect(page.getByRole("dialog")).toContainText(own);
});

test("advice from the version before keeps the app's own Feel and Remember, and is asked for once more", async ({ page, context, supabase }) => {
  await nobody(supabase);
  const id = await wrote(supabase, { day: "2026-12-21", time: "15:00", note: "They cut me off again", pattern: "unheard" });
  const { feel: _, remember: __, ...old } = ANSWERS.evening as unknown as Record<string, unknown>;
  await supabase.db
    .as(ANNA)
    .query("insert into daily_cards (id, local_date, coach) values (gen_random_uuid(), $1, $2)", [TODAY, JSON.stringify({ ...old, focus: "From before", read: [id] })]);
  const asked = await gemini(context);
  await open(page);
  await expect(morning(page)).toContainText("From before");
  await expect(morning(page)).toContainText("RememberMy job is to be clear. They can decide.");
  await expect(morning(page)).toContainText("FeelGrounded");
  await settings(supabase, { gemini_since: YES });
  await page.reload();
  await expect(morning(page)).toContainText(ANSWERS.evening.focus);
  expect(evenings(asked)).toHaveLength(1);
});

test("what he writes after midnight counts for that morning", async ({ page, context, supabase }) => {
  await allow(supabase, YES);
  await wrote(supabase, { day: "2026-12-21", time: "15:00", note: "They cut me off again", pattern: "unheard" });
  await wrote(supabase, { day: TODAY, time: "00:40", note: "Can't sleep, it keeps replaying", pattern: "replaying" });
  const asked = await gemini(context);
  await open(page);
  await expect(morning(page)).toContainText("From 2 entries yesterday.");
  expect(evenings(asked)[0].lines.map((l) => [l.when, l.text])).toEqual([
    ["today, night", "Can't sleep, it keeps replaying"],
    ["today, afternoon", "They cut me off again"],
  ]);
});

test.describe("an app that stays open", () => {
  test.use({ expectedErrors: [FAILED_REQUEST] });

  test("tries again by itself, and shows the answer once he has looked away", async ({ page, context, supabase }) => {
    await allow(supabase, YES);
    await wrote(supabase, { day: "2026-12-21", time: "15:00", note: "They cut me off again", pattern: "unheard" });
    let works = false;
    const asked = await gemini(context, () => (works ? {} : { status: 502, json: { error: "No answer" } }));
    await open(page);
    await expect(morning(page)).toContainText("let me finish this point");
    await expect.poll(() => evenings(asked).length).toBe(1);
    works = true;
    await page.clock.setSystemTime(at("10:11"));
    await page.clock.runFor(16_000);
    await expect.poll(() => supabase.db.as(ANNA).query("select 1 from daily_cards where coach is not null")).toHaveLength(1);
    await expect(morning(page)).toContainText("let me finish this point"); // he is reading it
    const tab = (name: string) => page.getByRole("link", { name }).filter({ visible: true });
    await tab("Growth").click();
    await tab("Today").click();
    await expect(morning(page)).toContainText(ANSWERS.evening.focus);
    expect(evenings(asked)).toHaveLength(2);
  });
});

test("nothing is asked while the app is not on the screen", async ({ page, context, supabase }) => {
  await allow(supabase, YES);
  await wrote(supabase, { day: "2026-12-21", time: "15:00", note: "They cut me off again", pattern: "unheard" });
  const asked = await gemini(context);
  await page.addInitScript(() => {
    let state = "hidden";
    Object.defineProperty(document, "visibilityState", { get: () => state });
    Object.assign(window, {
      show() {
        state = "visible";
        document.dispatchEvent(new Event("visibilitychange"));
      },
    });
  });
  await open(page, "05:00");
  await page.waitForLoadState("networkidle");
  expect(evenings(asked)).toHaveLength(0);
  await page.clock.setSystemTime(at("08:00"));
  await page.evaluate(() => (window as unknown as { show(): void }).show());
  await expect(morning(page)).toContainText(ANSWERS.evening.focus);
  expect(evenings(asked)).toHaveLength(1);
});

test.describe("a line for his profile", () => {
  const line = (text: string, words: string, part = "drives", n = 1) => ({
    part,
    line: text,
    more: part === "drives" ? { trigger: "Being cut off", does: "I go quiet.", truer: "I can say one line." } : null,
    from: [{ in: "entry", n, words }],
  });
  const facts = (supabase: Supabase) => () => supabase.db.as(ANNA).query("select line, mine from facts where deleted_at is null order by line");
  const cards = (supabase: Supabase) => () => supabase.db.as(ANNA).query("select coach ? 'grow' g from daily_cards where coach is not null");
  const note = "They cut me off again and I said nothing";

  test("comes with the evening's advice, is his to check, and stays off the card", async ({ page, context, supabase }) => {
    await allow(supabase, YES);
    await wrote(supabase, { day: "2026-12-21", time: "15:00", note, pattern: "unheard" });
    const grow = [
      line("If I speak, they laugh.", "I said nothing"),
      line("You paint.", "I paint a lot", "now"), // nowhere in his words
      line("You are calm.", "cut me off", "short"), // only the first look writes the summary
    ];
    await gemini(context, (body) => (body.kind === "evening" ? { json: { ...ANSWERS.evening, grow } } : {}));
    await open(page);
    await expect(morning(page)).toContainText(ANSWERS.evening.focus);
    await expect.poll(facts(supabase)).toEqual([{ line: "If I speak, they laugh.", mine: null }]);
    await expect.poll(cards(supabase)).toEqual([{ g: false }]);
    await page.getByRole("link", { name: "Growth" }).filter({ visible: true }).click();
    await expect(region(page, "My profile")).toContainText("1 new line to look at");
  });

  test("two devices and a second look: three at most for one evening, and what he answered stays", async ({ page, context, supabase, otherDevice }) => {
    await allow(supabase, YES);
    await wrote(supabase, { day: "2026-12-21", time: "15:00", note, pattern: "unheard" });
    const rounds = [
      [line("One", "They cut me off"), line("Two", "cut me off again")],
      [line("One", "They cut me off"), line("Three", "I said nothing"), line("Four", "off again")],
    ];
    const answer = (body: Body, grow: object[]) => (body.kind === "evening" ? { json: { ...ANSWERS.evening, grow } } : {});
    await gemini(context, (body) => answer(body, rounds[0]));
    await open(page);
    await expect.poll(facts(supabase)).toHaveLength(2);
    // Closed here, or this device can be the one that sees the later entry first.
    await page.goto("about:blank");
    await supabase.db.as(ANNA).query("update facts set mine = false, updated_at = now() where line = 'Two'");
    // One more entry for that evening arrives, so the other device looks again.
    await wrote(supabase, { day: "2026-12-21", time: "20:00", note: "I said it to her at dinner", side: "good" });
    const other = await otherDevice();
    await gemini(other.context(), (body) => answer(body, rounds[1].map((l) => ({ ...l, from: [{ ...l.from[0], n: 2 }] }))));
    await open(other);
    await expect.poll(facts(supabase)).toHaveLength(3);
    await other.waitForLoadState("networkidle");
    expect(await facts(supabase)()).toEqual([
      { line: "One", mine: null },
      { line: "Three", mine: null },
      { line: "Two", mine: false },
    ]);
  });
});
