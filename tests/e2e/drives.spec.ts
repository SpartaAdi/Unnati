import type { Page } from "@playwright/test";
import type { WeekAnswer } from "../../src/lib/coach/asks";
import { ANNA } from "../db/harness.ts";
import { ANSWERS } from "../unit/coach/ask-samples";
import { say, sheet, tap, title } from "./box";
import { allow, gemini, nobody, plan, region, type Supabase, wrote, weekly } from "./coach";
import { expect, started, test } from "./test";

// 2026-12-20 is a Sunday. The page looks back from there, all week.
const at = (time: string, day = "2026-12-21") => new Date(`${day}T${time}:00+05:30`);
const SINCE = "2026-11-20T00:00:00Z";
const pattern = "unheard";
const WEEK = ANSWERS.week as WeekAnswer;
const [DRIVE] = WEEK.drives;
const OWN = "If they don't agree, I failed."; // the playbook's

async function threeDays(supabase: Supabase) {
  return [
    await wrote(supabase, { day: "2026-12-08", time: "15:00", note: "They cut me off in the review", pattern }),
    await wrote(supabase, { day: "2026-12-10", time: "15:30", note: "At home nobody asked what I thought", pattern }),
    await wrote(supabase, { day: "2026-12-12", time: "14:30", note: "My idea was talked over", pattern }),
  ];
}
async function open(page: Page, now = at("08:00")) {
  await page.clock.install({ time: now });
  await page.goto("/growth");
  await started(page);
}
const section = (page: Page) => region(page, "What drives me");
async function look(page: Page) {
  await section(page).getByRole("button", { name: "Look closer" }).click();
  await expect(title(page)).toHaveText("What drives me");
}
const saved = (supabase: Supabase, sql: string) => supabase.db.as(ANNA).query(sql);

test("two days are not a pattern yet", async ({ page, supabase }) => {
  await wrote(supabase, { day: "2026-12-08", time: "15:00", note: "They cut me off", pattern });
  await wrote(supabase, { day: "2026-12-10", time: "15:00", note: "They cut me off", pattern });
  await wrote(supabase, { day: "2026-12-10", time: "16:00", note: "They cut me off", pattern });
  await open(page);
  await expect(section(page)).toContainText("This starts after three hard moments of the same kind, on three days.");
  await expect(section(page).getByRole("button")).toHaveCount(0);
});

test("nothing hard yet, nothing shown", async ({ page, supabase }) => {
  await wrote(supabase, { day: "2026-12-08", time: "15:00", note: "A long walk", side: "good" });
  await open(page);
  await expect(region(page, "Past days")).toBeVisible();
  await expect(section(page)).toHaveCount(0);
});

test("when nobody answers, the page stands on counts and the playbook", async ({ page, context, supabase }) => {
  await nobody(supabase);
  const asked = await gemini(context);
  const [first] = await threeDays(supabase);
  await wrote(supabase, { day: "2026-12-14", time: "12:00", note: "I finished my point", pattern, side: "good" });
  await saved(
    supabase,
    `insert into situations (id, local_date, created_at, mood_check_id, note, status, choice, closed_at, is_private)
     values (gen_random_uuid(), '2026-12-08', '2026-12-08T09:30:00Z', '${first}', 'x', 'closed', 'say', '2026-12-08T12:30:00Z', false)`,
  );
  await open(page);
  await expect(section(page)).toContainText("Not heard");
  await look(page);
  const one = sheet(page).getByRole("article", { name: "Not heard" });
  await expect(one).toContainText("Mostly at work, in the afternoon");
  await expect(one).toContainText(OWN);
  await expect(one).toContainText("My job is to be clear. They can decide.");
  await expect(one).not.toContainText("What I do");
  await expect(one).not.toContainText("What it costs"); // one closed moment says little
  await expect(one).not.toContainText("May come from");
  await expect(one).toContainText("Once I said it the same day. Once I met it calmly.");
  await one.getByRole("button", { name: "3 times in 30 days" }).click();
  await expect(one.getByTestId("note")).toHaveText(["My idea was talked over", "At home nobody asked what I thought", "They cut me off in the review"]);
  await one.getByRole("button", { name: "3 times in 30 days" }).click();
  await one.getByRole("button", { name: "Show them" }).click();
  await expect(one.getByTestId("note")).toHaveText(["I finished my point", "They cut me off in the review"]);
  await one.getByRole("button", { name: /I finished my point/ }).click();
  await expect(sheet(page).last()).toContainText("I finished my point"); // it opens like everywhere else
  expect(asked).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("That's me goes into the plan and the morning, on both devices", async ({ page, supabase, otherDevice }) => {
  await threeDays(supabase);
  await wrote(supabase, { day: "2026-12-19", time: "12:00", note: "They cut me off", pattern });
  await plan(supabase, ["unfair", "unheard"]);
  await open(page);
  await look(page);
  const one = sheet(page).getByRole("article", { name: "Not heard" });
  await expect(one).toContainText("The plan's thought");
  await expect(one).toContainText("My own line for unheard");
  await one.getByRole("button", { name: "That's me" }).click();
  await expect(one.getByRole("button", { name: "That's me" })).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() => saved(supabase, "select local_date::text d, beliefs->0->>'thought' t, beliefs->0->'mine' mine from profiles"))
    .toEqual([{ d: "2026-12-20", t: "The plan's thought", mine: true }]);
  await tap(page, "Close");
  const other = await otherDevice();
  await other.clock.install({ time: at("08:05") });
  await other.goto("/today");
  await started(other);
  await expect(region(other, "Good morning")).toContainText("The plan's truer one");
});

test("Not me takes it off for the week, and Undo brings it back", async ({ page, context, supabase }) => {
  await threeDays(supabase);
  await plan(supabase);
  await open(page);
  await look(page);
  const one = sheet(page).getByRole("article", { name: "Not heard" });
  await one.getByRole("button", { name: "Not me" }).click();
  await expect(one).toHaveCount(0);
  await expect(region(page, "My 30 days")).not.toContainText("The plan's thought");
  await tap(page, "Undo");
  await expect(one).toContainText("The plan's thought");
  await expect.poll(() => saved(supabase, "select belief_shifts->0->>'from' b from sprints")).toEqual([{ b: "The plan's thought" }]);
  await one.getByRole("button", { name: "Not me" }).click();
  await tap(page, "Close");
  await expect(section(page).getByRole("button", { name: "Look closer" })).toHaveCount(0);
  await page.reload();
  await started(page);
  await expect(section(page)).toContainText("Nothing else this week.");
  // A week later the page has another thought, and the request says which one not to say.
  // The app is closed in between: a page that is reloaded just as it asks counts that as a try, and waits an hour.
  await page.goto("about:blank");
  await allow(supabase, SINCE);
  const asked = await gemini(context);
  for (const day of ["2026-12-22", "2026-12-23", "2026-12-24"]) await wrote(supabase, { day, time: "15:00", note: "They cut me off", pattern });
  await page.clock.setSystemTime(at("08:00", "2026-12-28"));
  await page.goto("/growth");
  await started(page);
  await expect.poll(() => asked.filter((a) => a.kind === "week").length).toBe(1);
  expect(asked.find((a) => a.kind === "week")).toMatchObject({ refused: [{ pattern, thought: "The plan's thought" }], explain: [pattern] });
  await look(page);
  await expect(one).toContainText(DRIVE.thought);
});

test("the AI's words, with his own as the reason, until that entry goes", async ({ page, context, supabase }) => {
  await allow(supabase, SINCE);
  await threeDays(supabase);
  await wrote(supabase, { day: "2026-12-15", time: "12:00", note: "A long walk", side: "good" });
  await wrote(supabase, { day: "2026-12-16", time: "12:00", note: "Lunch outside", side: "good" });
  await wrote(supabase, { day: "2026-12-17", time: "12:00", note: "Slept well", side: "good" });
  // Newest first: the one from home is the fifth.
  const drives = [{ ...DRIVE, origin: { from: "line", n: 5, words: "nobody asked what I thought" } }];
  const asked = await gemini(context, () => ({ json: { ...WEEK, drives } }));
  await open(page);
  await expect(region(page, "Your week")).toContainText(WEEK.noticed);
  await look(page);
  const one = sheet(page).getByRole("article", { name: "Not heard" });
  await expect(one).toContainText("Being cut off. Mostly at work, in the afternoon");
  await expect(one).toContainText(DRIVE.does!);
  await expect(one).toContainText('You wrote: nobody asked what I thought');
  await expect(sheet(page).getByLabel(WEEK.question!)).toBeVisible();
  expect(JSON.stringify(await saved(supabase, "select beliefs, week from profiles"))).not.toContain("nobody asked");
  expect(weekly(asked)).toHaveLength(1);
  await one.getByRole("button", { name: "3 times in 30 days" }).click();
  await one.getByRole("button", { name: /At home nobody asked/ }).click();
  await sheet(page).last().getByRole("button", { name: "Delete" }).click();
  await sheet(page).last().getByRole("button", { name: /^(Yes, delete|Delete)/ }).click();
  await expect(sheet(page).getByText("You wrote:")).toHaveCount(0);
  await expect.poll(() => saved(supabase, "select beliefs from profiles")).toEqual([{ beliefs: [] }]);
});

test("one question a week, which he can keep here, change and delete", async ({ page, context, supabase }) => {
  await threeDays(supabase);
  await open(page);
  await look(page);
  const box = sheet(page).getByRole("textbox");
  await expect(box).toHaveCount(1);
  await box.fill("In my first job");
  await tap(page, "Save");
  await expect(sheet(page)).toContainText("In my first job");
  await expect(box).toHaveCount(0);
  await expect
    .poll(() => saved(supabase, "select interview->0->>'answer' a, interview->0->'kept' k from profiles"))
    .toEqual([{ a: "In my first job", k: null }]);
  await tap(page, "Edit answer");
  await box.fill("In my first job, with [no one]");
  await sheet(page).getByRole("checkbox", { name: /Keep this one here/ }).check();
  await tap(page, "Save");
  await expect.poll(() => saved(supabase, "select interview->0->'kept' k from profiles")).toEqual([{ k: true }]);
  // Kept, so it is in no request.
  await allow(supabase, SINCE);
  const asked = await gemini(context);
  await wrote(supabase, { day: "2026-12-22", time: "15:00", note: "They cut me off", pattern });
  await wrote(supabase, { day: "2026-12-23", time: "15:00", note: "Lunch", side: "good" });
  await wrote(supabase, { day: "2026-12-24", time: "15:00", note: "Tea", side: "good" });
  await page.clock.setSystemTime(at("08:00", "2026-12-28"));
  await page.reload();
  await started(page);
  await expect.poll(() => asked.filter((a) => a.kind === "week").length).toBe(1);
  expect(asked.find((a) => a.kind === "week")).toMatchObject({ told: [] });
  await look(page);
  await tap(page, "Earlier answers");
  await expect(sheet(page)).toContainText("In my first job, with [no one]");
  await tap(page, "Delete answer");
  await expect(sheet(page)).not.toContainText("In my first job");
  await expect.poll(() => saved(supabase, "select count(*)::int n from profiles where interview::text like '%first job%'")).toEqual([{ n: 0 }]);
});

test("the question can wait: not after a hard moment, and Skip is an answer", async ({ page, supabase }) => {
  await threeDays(supabase);
  await open(page);
  await say(page, "They cut me off again");
  await tap(page, "Later");
  await look(page);
  await expect(sheet(page).getByRole("article")).toHaveCount(1);
  await expect(sheet(page).getByRole("textbox")).toHaveCount(0);
  await tap(page, "Close");
  await page.clock.setSystemTime(at("08:20"));
  await page.clock.runFor(16_000);
  await look(page);
  await expect(sheet(page).getByRole("textbox")).toHaveCount(1);
  await tap(page, "Skip");
  await expect(sheet(page).getByRole("textbox")).toHaveCount(0);
  await page.reload();
  await started(page);
  await look(page);
  await expect(sheet(page).getByRole("textbox")).toHaveCount(0);
});

test("an unsafe answer opens help, and is saved only as a private entry", async ({ page, supabase }) => {
  await threeDays(supabase);
  await open(page);
  await look(page);
  await sheet(page).getByRole("textbox").fill("I want to end my life");
  await tap(page, "Save");
  await expect(title(page)).toHaveText("You don't have to handle this alone.");
  await tap(page, "Done");
  await expect(section(page)).toHaveCount(0);
  await expect.poll(() => saved(supabase, "select note from mood_checks where is_private")).toEqual([{ note: "I want to end my life" }]);
  expect(await saved(supabase, "select id from profiles where interview::text like '%end my life%'")).toEqual([]);
});

test("danger that the AI sees in the week opens help, and takes nothing he said away", async ({ page, context, supabase }) => {
  await allow(supabase, SINCE);
  await threeDays(supabase);
  for (const day of ["2026-12-15", "2026-12-16", "2026-12-17"]) await wrote(supabase, { day, time: "12:00", note: "Lunch", side: "good" });
  await saved(
    supabase,
    `insert into profiles (id, local_date, created_at, interview) values (gen_random_uuid(), '2026-12-13', '2026-12-14T05:00:00Z',
     '[{"question":"When did you first feel this?","answer":"It is all too heavy to carry","at":"2026-12-14T05:00:00Z"}]')`,
  );
  await gemini(context, () => ({ json: { danger: true } }));
  await open(page);
  await expect(title(page)).toHaveText("You don't have to handle this alone.");
  // Which of the many texts it meant is not known, so none is put aside. And it is not asked again this week.
  await expect.poll(() => saved(supabase, "select week->'read' r from profiles where local_date = '2026-12-20'")).toEqual([{ r: [] }]);
  expect(await saved(supabase, "select interview->0->>'answer' a from profiles where local_date = '2026-12-13'")).toEqual([{ a: "It is all too heavy to carry" }]);
  expect(await saved(supabase, "select id from mood_checks where is_private")).toEqual([]);
});
