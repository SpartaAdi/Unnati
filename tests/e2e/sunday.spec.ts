import type { Page } from "@playwright/test";
import { dayId } from "../../src/lib/store/local-store";
import { ANNA } from "../db/harness.ts";
import { ANSWERS } from "../unit/coach/ask-samples";
import { look, row, say, sheet, tap, title } from "./box";
import { abilities, allow, type Body, gemini, nobody, plan, proof, region, type Supabase, wrote } from "./coach";
import { expect, FAILED_REQUEST, started, test } from "./test";

const SUNDAY = "2026-12-20";
const at = (time: string, day = SUNDAY) => new Date(`${day}T${time}:00+05:30`);
const sql = (supabase: Supabase, text: string, params?: unknown[]) => supabase.db.as(ANNA).query(text, params);
const fits = (page: Page) =>
  page.evaluate(() => [document.documentElement, ...document.querySelectorAll("dialog[open]")].every((e) => e.scrollWidth <= e.clientWidth));
const OPEN = "How was your week? What worked, and what didn't?";
const CHANGE = "What is the one thing you want to do differently next week?";
const HARD = "They spoke over me, and nobody asked what I thought. Then I went home.";
const HELP = "You don't have to handle this alone.";

/** Two entries, the first early enough for a week to look back on. */
async function week(supabase: Supabase) {
  const hard = await wrote(supabase, { day: "2026-12-15", time: "15:00", note: HARD, pattern: "unheard" });
  const good = await wrote(supabase, { day: "2026-12-17", time: "12:00", note: "A long walk with my sister", side: "good" });
  return { hard, good };
}
/** Past the morning card: one card at a time. */
async function open(page: Page, time = "11:00") {
  await page.clock.install({ time: at(time) });
  await page.goto("/today");
  await started(page);
  await region(page, "Good morning").getByRole("button", { name: "Done" }).click();
  await page.waitForLoadState("networkidle");
}
const card = (page: Page) => region(page, "Look back on your week");
const fill = (page: Page, question: string, words: string) => sheet(page).getByLabel(question).fill(words);
const kinds = (asked: Body[], ...kinds: string[]) => asked.filter((a) => kinds.includes(a.kind));
/** Which line of a request holds these words, counted from one. */
const lineOf = (body: Body, words: string) => (body.lines as { text: string }[]).findIndex((l) => l.text.includes(words)) + 1;

/** Answers as the AI would, with the place of his words in what was sent. */
const answers = (body: Body) => {
  if (body.kind === "sunday")
    return {
      json: {
        questions:
          body.page === 2
            ? [{ question: "Nobody asked what you thought. What did you want them to know?", about: { n: lineOf(body, HARD), words: "nobody asked what I thought" } }]
            : [{ question: "What has become of the early nights?", about: null }],
      },
    };
  if (body.kind !== "review") return {};
  const from = [{ in: "entry", n: lineOf(body, HARD), words: "Then I went home" }];
  return {
    json: {
      ...ANSWERS.review,
      lines: [{ part: "now", line: "You go home when it gets loud.", more: null, from }],
      proofs: [{ n: lineOf(body, "A long walk"), ability: "calm", level: 3 }],
      pair: null,
    },
  };
};

test("four short pages, what the week adds up to, and what he decides about it", async ({ page, context, supabase, otherDevice }) => {
  await allow(supabase, "2026-12-01T03:30:00Z");
  const { hard } = await week(supabase);
  await plan(supabase);
  await abilities(supabase, { calm: [2, "2026-12-14"], speak_up: [2, "2026-12-14"] });
  await proof(supabase, hard, "calm", 3, "2026-12-15");
  await proof(supabase, await wrote(supabase, { day: "2026-12-16", time: "15:00", note: "I counted to three" }), "calm", 3, "2026-12-16");
  await sql(
    supabase,
    "insert into facts (id, local_date, created_at, updated_at, part, line, mine, sources) values (gen_random_uuid(), '2026-12-10', $1, $1, 'now', 'You wait for the keys to the new flat.', true, '[]')",
    ["2026-12-10T05:00:00Z"],
  );
  const asked = await gemini(context, answers);
  await open(page);
  await card(page).getByRole("button", { name: "Start" }).click();
  await expect(title(page)).toHaveText("Your week");
  await expect(sheet(page)).toContainText("Page 1 of 4.");
  await expect(sheet(page).getByText("Your one thing")).toHaveCount(0); // the day is still long
  expect(kinds(asked, "sunday")).toEqual([]);
  await fill(page, OPEN, "The walks worked. The review didn't.");
  await tap(page, "Next");

  await expect(title(page)).toHaveText("What happened");
  await expect(sheet(page)).toContainText("You wrote on Tuesday 15 December");
  await expect(sheet(page).locator("q")).toHaveText("They spoke over me, and nobody asked what I thought.");
  await fill(page, "Nobody asked what you thought. What did you want them to know?", "That the plan has a hole.");
  expect(await fits(page)).toBe(true);
  await tap(page, "Next");

  await expect(title(page)).toHaveText("Where you stand");
  await expect(sheet(page).getByRole("region", { name: "Your four areas today" })).toBeVisible();
  await sheet(page).getByRole("slider", { name: "Health" }).fill("7");
  await tap(page, "Next"); // the question left out

  await expect(title(page)).toHaveText("Next week");
  await expect(sheet(page).getByRole("button", { name: "That's enough" })).toHaveCount(0);
  await fill(page, CHANGE, "I ask before I leave.");
  await tap(page, "Next");

  await expect(title(page)).toHaveText("Your week");
  await expect(sheet(page)).toContainText("You spoke up twice this week, sooner than before.");
  await expect(sheet(page).getByRole("region", { name: "Next week" })).toContainText("I ask before I leave.");
  expect(kinds(asked, "sunday").map((a) => a.page)).toEqual([2, 3]);
  expect(kinds(asked, "review")).toMatchObject([
    {
      pair: false,
      said: [1, 2, 3], // which of all he told belongs to this week
      known: { told: [{ question: OPEN, answer: "The walks worked. The review didn't." }, { answer: "That the plan has a hole." }, { question: CHANGE, answer: "I ask before I leave." }] },
    },
  ]);
  await expect.poll(() => sql(supabase, "select pillar_scores->>'health' h from profiles where pillar_scores is not null")).toEqual([{ h: "7" }]);
  expect(await fits(page)).toBe(true);

  // One line for his plan, only when he says so.
  await tap(page, "Put it in my plan");
  await expect(sheet(page)).toContainText("In my plan now");
  await expect
    .poll(() => sql(supabase, "select feeling_shifts->1->>'from' f, feeling_shifts->1->>'how' h from sprints"))
    .toEqual([{ f: "speak_up", h: ANSWERS.review && "change" in ANSWERS.review ? ANSWERS.review.change!.how : "" }]);
  // What may be over, and what is new.
  const over = sheet(page).getByRole("region", { name: "Is this over?" });
  await expect(over).toContainText("You wait for the keys to the new flat.");
  await over.getByRole("button", { name: "Yes, it's over" }).click();
  const fresh = sheet(page).getByRole("region", { name: "New in your profile" });
  await expect(fresh).toContainText("You go home when it gets loud.");
  await fresh.getByRole("button", { name: "That's me" }).click();
  await expect(fresh.getByRole("button", { name: "That's me" })).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() => sql(supabase, "select line, mine, until::text u from facts order by local_date"))
    .toEqual([
      { line: "You wait for the keys to the new flat.", mine: true, u: SUNDAY },
      { line: "You go home when it gets loud.", mine: true, u: null },
    ]);
  // The third day that shows it.
  await expect(sheet(page).getByRole("region", { name: "One level up" })).toContainText("Staying calm: level 3");
  await tap(page, "Done");
  await expect(sheet(page)).toHaveCount(0);
  await expect(card(page)).toHaveCount(0);
  await expect.poll(() => sql(supabase, "select local_date::text d from evenings")).toEqual([{ d: SUNDAY }]);
  await expect.poll(() => sql(supabase, "select local_date::text d from daily_cards where coach is not null and local_date > '2026-12-20'")).toEqual([{ d: "2026-12-21" }]);

  // His other device has nothing more to ask, and the week stays in Growth.
  const other = await otherDevice();
  await other.clock.install({ time: at("11:30") });
  await other.goto("/growth");
  await started(other);
  await expect(row(other, "My weeks")).toContainText("You spoke up twice this week");
  await expect(await look(other, "My weeks")).toContainText("What helped: Saying one line the same day.");
  await other.goto("/today");
  await started(other);
  await expect(region(other, "How is it going so far?").or(region(other, "For today")).first()).toBeVisible();
  await expect(card(other)).toHaveCount(0);
});

test("he stops halfway and goes on on the other device, also without an AI", async ({ page, context, supabase, otherDevice }) => {
  await nobody(supabase);
  await week(supabase);
  const asked = await gemini(context);
  await open(page);
  await card(page).getByRole("button", { name: "Start" }).click();
  await fill(page, OPEN, "It was long.");
  await tap(page, "Next");
  // The app asks about his strongest hard and good moment.
  await expect(title(page)).toHaveText("What happened");
  await expect(sheet(page).locator("q")).toHaveText(["They spoke over me, and nobody asked what I thought.", "A long walk with my sister"]);
  await tap(page, "Close");
  await expect(card(page).getByRole("button", { name: "Go on" })).toBeVisible();
  const other = await otherDevice();
  await other.clock.install({ time: at("11:10") });
  await other.goto("/today");
  await started(other);
  await card(other).getByRole("button", { name: "Go on" }).click();
  await expect(title(other)).toHaveText("What happened");
  await fill(other, "What made this go well?", "No phones.");
  await tap(other, "That's enough");
  // Straight to the end, and nothing is made up.
  await expect(title(other)).toHaveText("Your week");
  await expect(sheet(other)).toContainText("1 good, 1 tough");
  await expect(sheet(other).getByRole("heading", { level: 3 })).toHaveCount(0);
  await tap(other, "Done");
  await expect(card(other)).toHaveCount(0);
  await expect.poll(() => sql(supabase, "select week->>'done' d from profiles where week is not null")).toEqual([{ d: "true" }]);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(card(page)).toHaveCount(0);
  expect(asked).toEqual([]);
});

test("on Monday evening it is there too, below closing the day", async ({ page, supabase }) => {
  await nobody(supabase);
  await week(supabase);
  await page.clock.install({ time: at("14:00", "2026-12-21") });
  await page.goto("/today");
  await started(page);
  await card(page).getByRole("button", { name: "Tonight" }).click();
  await expect(card(page)).toHaveCount(0);
  await page.clock.setSystemTime(at("21:05", "2026-12-21"));
  await page.clock.runFor(20_000);
  await expect(region(page, "Close the day")).toBeVisible();
  await expect(card(page).getByRole("button", { name: "Just close the day" })).toHaveCount(0);
  await region(page, "Close the day").getByRole("button").first().click();
  for (const button of ["Not today", "Skip", "Skip", "Close the day"]) if (button !== "Not today" || (await sheet(page).getByRole("button", { name: button }).count())) await tap(page, button);
  await expect(page.getByText("Day closed. Rest well.")).toBeVisible();
  await card(page).getByRole("button", { name: "Start" }).click();
  await expect(title(page)).toHaveText("Your week");
});

test.describe("a week from the older app", () => {
  test.use({ expectedErrors: [FAILED_REQUEST] });
  test("is asked about anew, and its old change is left out", async ({ page, context, supabase }) => {
    await allow(supabase);
    const { hard } = await week(supabase);
    await plan(supabase, ["unheard"]);
    await sql(supabase, "insert into profiles (id, local_date, created_at, week) values ($1, $2, $3, $4)", [
      await dayId(ANNA, "profiles", SUNDAY),
      SUNDAY,
      `${SUNDAY}T05:00:00Z`,
      JSON.stringify({ noticed: "You went quiet twice.", change: { pattern: "unheard", how: "If I'm cut off, I raise a hand." }, read: [hard], used: true }),
    ]);
    let silent = true;
    const asked = await gemini(context, (body) => (body.kind === "review" && silent ? { status: 502 } : answers(body)));
    await open(page);
    await card(page).getByRole("button", { name: "Start" }).click();
    await tap(page, "That's enough");
    await expect(sheet(page).getByRole("button", { name: "Done" })).toBeVisible();
    await expect(sheet(page)).toContainText("You went quiet twice.");
    await expect(sheet(page)).not.toContainText("raise a hand");
    silent = false;
    await tap(page, "Close");
    await card(page).getByRole("button", { name: "Go on" }).click();
    await expect(sheet(page)).toContainText("You spoke up twice this week, sooner than before.");
    expect(kinds(asked, "review").length).toBeGreaterThan(1);
  });
});

test("later today, and in the evening it takes the place of closing the day", async ({ page, supabase }) => {
  await nobody(supabase);
  await week(supabase);
  await open(page);
  await card(page).getByRole("button", { name: "Tonight" }).click();
  await expect(card(page)).toHaveCount(0);
  await page.clock.setSystemTime(at("21:05"));
  await page.clock.runFor(20_000);
  await expect(card(page)).toBeVisible();
  await expect(card(page).getByRole("button", { name: "Tonight" })).toHaveCount(0);
  await expect(region(page, "Close the day")).toHaveCount(0);
  await card(page).getByRole("button", { name: "Start" }).click();
  await expect(sheet(page)).toContainText("Your one thing"); // the day ends with it
  await tap(page, "Not today");
  await expect.poll(() => sql(supabase, "select task_done t from daily_cards")).toEqual([{ t: "no" }]);
  await tap(page, "Close");
  await card(page).getByRole("button", { name: "Just close the day" }).click();
  await expect(title(page)).toHaveText("How was today?");
  await tap(page, "Skip");
  await tap(page, "Skip");
  await tap(page, "Close the day");
  await expect(page.getByText("Day closed. Rest well.")).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  // It waits until Tuesday night, also in the evening and once the day is closed.
  for (const [day, there] of [["2026-12-21", 1], ["2026-12-22", 1], ["2026-12-23", 0]] as const) {
    await page.clock.setSystemTime(at("11:00", day));
    await page.clock.runFor(20_000);
    const done = region(page, "Good morning").getByRole("button", { name: "Done" });
    await expect(done).toBeVisible();
    await done.click();
    await expect(region(page, "For today")).toBeVisible();
    await expect(card(page)).toHaveCount(there);
  }
});

test("with one or two days there is no week yet, and before ten it is still early", async ({ page, supabase }) => {
  await wrote(supabase, { day: "2026-12-18", time: "12:00", note: "The first day", side: "good" });
  await open(page);
  await expect(region(page, "For today")).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  await week(supabase);
  await page.clock.setSystemTime(at("09:30"));
  await page.reload();
  await started(page);
  await expect(region(page, "For today")).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  await page.clock.setSystemTime(at("10:01"));
  await page.clock.runFor(20_000);
  await expect(card(page)).toBeVisible();
});

test("he need not wait for the questions, nor for the end", async ({ page, context, supabase }) => {
  await allow(supabase, "2026-12-01T03:30:00Z");
  await week(supabase);
  let answer = () => {};
  const late = new Promise<void>((done) => (answer = done));
  await gemini(context, (body) => ({ ...answers(body), ...(["sunday", "review"].includes(body.kind) && { after: late }) }));
  await open(page);
  await card(page).getByRole("button", { name: "Start" }).click();
  await fill(page, OPEN, "It was long.");
  await tap(page, "Next");
  await expect(title(page)).toHaveText("One moment");
  await tap(page, "Don't wait");
  await expect(title(page)).toHaveText("What happened");
  await expect(sheet(page).getByLabel("How do you see this now, and what would you do the next time?")).toBeVisible();
  await tap(page, "That's enough");
  await expect(title(page)).toHaveText("Your week");
  await tap(page, "Don't wait");
  await expect(sheet(page)).toContainText('You find it in Growth, under "My weeks".');
  await tap(page, "Done");
  answer();
  await page.getByRole("link", { name: "Growth" }).filter({ visible: true }).click();
  await expect(row(page, "My weeks")).toContainText("You spoke up twice this week");
  // The late questions do not come after all: the page was asked already.
  expect(await sql(supabase, "select count(*)::int n from talk where question like 'Nobody asked%'")).toEqual([{ n: 0 }]);
});

test.describe("when the AI is down", () => {
  test.use({ expectedErrors: [FAILED_REQUEST] });
  test("the app asks its own questions, and he sees no error", async ({ page, context, supabase }) => {
    await allow(supabase, "2026-12-01T03:30:00Z");
    await week(supabase);
    await gemini(context, () => ({ status: 502, json: { error: "No answer" } }));
    await open(page);
    await card(page).getByRole("button", { name: "Start" }).click();
    await tap(page, "Next");
    await expect(title(page)).toHaveText("What happened");
    await tap(page, "Next");
    await expect(title(page)).toHaveText("Where you stand");
    await tap(page, "Next");
    await expect(title(page)).toHaveText("Next week");
    await tap(page, "Next");
    await expect(title(page)).toHaveText("Your week");
    await expect(sheet(page)).toContainText("1 good, 1 tough");
    await tap(page, "Done");
    await expect(card(page)).toHaveCount(0);
  });
});

test("unsafe words in an answer get human help, and the week can wait", async ({ page, context, supabase }) => {
  await allow(supabase, "2026-12-01T03:30:00Z");
  await week(supabase);
  const asked = await gemini(context, answers);
  await open(page);
  await card(page).getByRole("button", { name: "Start" }).click();
  await fill(page, OPEN, "I want to end my life");
  await tap(page, "Next");
  await expect(title(page)).toHaveText(HELP);
  await expect.poll(() => sql(supabase, "select is_private p, note from mood_checks where is_private")).toEqual([{ p: true, note: "I want to end my life" }]);
  expect(await sql(supabase, "select answer, skipped from talk")).toEqual([{ answer: null, skipped: null }]);
  await tap(page, "Done");
  await expect(card(page)).toHaveCount(0);
  expect(kinds(asked, "sunday", "review")).toEqual([]);
});

test("a deleted entry takes its quote and the text of the week along", async ({ page, supabase }) => {
  await nobody(supabase);
  const { hard } = await week(supabase);
  await sql(supabase, "insert into profiles (id, local_date, created_at, week) values (gen_random_uuid(), $1, $2, $3)", [
    SUNDAY,
    `${SUNDAY}T06:00:00Z`,
    JSON.stringify({ noticed: "You went home early.", worked: "Walking.", read: [hard], done: true }),
  ]);
  await page.clock.install({ time: at("14:20") });
  await page.goto("/growth");
  await started(page);
  await expect(row(page, "My weeks")).toContainText("You went home early.");
  await look(page, "Past days");
  await page.getByRole("button", { name: "Tuesday 15 December", exact: true }).click();
  await tap(page, /They spoke over me/);
  await tap(page, "Delete");
  await tap(page, "Delete");
  await expect(sheet(page)).toHaveAccessibleName("Past days");
  await tap(page, "Close");
  await expect(row(page, "Past days")).toBeVisible();
  await expect(row(page, "My weeks")).toHaveCount(0);
});

test("a good and a hard week look the same to it", async ({ page, supabase }) => {
  await nobody(supabase);
  await week(supabase);
  await open(page);
  await say(page, "They cut me off again");
  await tap(page, "Later");
  await expect(card(page)).toContainText("About ten minutes: what worked, what didn't, and one thing for next week.");
});
