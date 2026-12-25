import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { ANSWERS } from "../unit/coach/ask-samples";
import { box, comeBack, entries, openOnes, plus, say, sheet, tap, title } from "./box";
import { allow, gemini, plan, region, type Supabase, wrote } from "./coach";
import { expect, started, test } from "./test";

const at = (time: string, day = "2026-12-23") => new Date(`${day}T${time}:00+05:30`);
const sql = (supabase: Supabase, text: string, params?: unknown[]) => supabase.db.as(ANNA).query(text, params);
const CUT = "He cut me off three times in the review";
const card = (page: Page) => sheet(page).getByRole("region", { name: "To feel better" });
const done = (supabase: Supabase) => expect.poll(() => sql(supabase, "select activity, lighter from activities order by created_at"));
const fits = (page: Page) =>
  page.evaluate(() => [document.documentElement, ...document.querySelectorAll("dialog[open]")].every((e) => e.scrollWidth <= e.clientWidth));
async function open(page: Page, time = "14:20", place = "/today") {
  await page.clock.install({ time: at(time) });
  await page.goto(place);
  await started(page);
}

test("after something hard there is something to do, and it knows what helped", async ({ page, supabase }) => {
  await open(page);
  await say(page, CUT);
  await expect(card(page)).toContainText("Prepare the talk, 10 minutes");
  await card(page).getByRole("button", { name: "Another one" }).click();
  await expect(card(page)).toContainText("Breathe slowly, 5 minutes");
  expect(await fits(page)).toBe(true);
  await card(page).getByRole("button", { name: "Do it now" }).click();
  await expect(title(page)).toHaveText("Breathe slowly");
  await expect(sheet(page).getByRole("timer")).toHaveText("5:00");
  expect(await fits(page)).toBe(true);
  await tap(page, "Lighter");
  await expect(sheet(page)).toBeHidden();
  await done(supabase).toEqual([{ activity: "breathe", lighter: true }]);
  await expect(region(page, "For today")).toContainText("Breathe slowly. Done, and it got lighter.");
  // Next time, what helped comes first.
  await say(page, "They cut me off again on the call");
  await expect(card(page)).toContainText("Breathe slowly");
});

test("writing it out is an entry, and not one more open thing", async ({ page, supabase }) => {
  const id = await wrote(supabase, { day: "2026-12-23", time: "11:00", note: "I keep going over it", pattern: "replaying" });
  await open(page);
  const today = region(page, "For today");
  await expect(today).toContainText("Write it out, 10 minutes.");
  await today.getByRole("button", { name: "Do it now" }).click();
  await expect(title(page)).toHaveText("Write it out");
  const text = "word ".repeat(2_900).trim();
  await sheet(page).getByLabel(/what would I tell a friend/).fill(text);
  await tap(page, "Good");
  await expect(sheet(page)).toBeHidden();
  await done(supabase).toEqual([{ activity: "write", lighter: true }]);
  await expect(entries(page)).toHaveCount(2);
  await expect(openOnes(page)).toHaveCount(0);
  await expect(today).toContainText("Write it out. Done, and it got lighter.");
  await expect
    .poll(() => sql(supabase, "select side, source, length(note) n, review->>'pattern' p from mood_checks where source = 'activity'"))
    .toEqual([{ side: "good", source: "activity", n: text.length, p: null }]);
  expect(await sql(supabase, "select mood_check_id from activities")).toEqual([{ mood_check_id: id }]);
});

test("still tough after writing: the ways out, but no second round and nothing open twice", async ({ page, supabase }) => {
  await open(page);
  await say(page, "I keep replaying what I said in the meeting");
  await expect(card(page)).toContainText("Write it out");
  await card(page).getByRole("button", { name: "Do it now" }).click();
  await sheet(page).getByLabel(/what would I tell a friend/).fill("I keep replaying it. I would tell a friend that nobody noticed.");
  await tap(page, "Tough");
  await expect(sheet(page).getByRole("group", { name: "Ways out" })).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  await tap(page, "Later");
  await expect(openOnes(page)).toHaveCount(1);
  await done(supabase).toEqual([{ activity: "write", lighter: false }]);
  await expect(region(page, "For today")).toContainText("Write it out. Done.");
});

test("on paper is fine too, and closing halfway loses nothing", async ({ page, supabase }) => {
  await open(page);
  await say(page, "I keep replaying what I said in the meeting");
  await card(page).getByRole("button", { name: "Do it now" }).click();
  await sheet(page).getByLabel(/what would I tell a friend/).fill("Half a thought");
  await page.keyboard.press("Escape");
  await region(page, "For today").getByRole("button", { name: "Do it now" }).click();
  await expect(sheet(page).getByLabel(/what would I tell a friend/)).toHaveValue("Half a thought");
  // The box that opens with + is another one.
  await page.keyboard.press("Escape");
  await plus(page).click();
  await expect(box(page)).toHaveValue("");
  await page.keyboard.press("Escape");
  await region(page, "For today").getByRole("button", { name: "Do it now" }).click();
  await sheet(page).getByLabel(/what would I tell a friend/).fill("");
  await tap(page, "Tough");
  await expect(sheet(page)).toBeHidden();
  await done(supabase).toEqual([{ activity: "write", lighter: false }]);
  await expect(entries(page)).toHaveCount(1);
});

test("Gemini's comes first, in its own words, also in Today and on the entry", async ({ page, context, supabase }) => {
  await allow(supabase);
  await gemini(context);
  await open(page);
  await page.waitForLoadState("networkidle");
  await say(page, "Vikram cut me off in the review");
  const { todo } = ANSWERS.tough as { todo: string };
  await expect(card(page)).toContainText("Breathe slowly, 5 minutes");
  await expect(card(page)).toContainText(todo);
  expect(await fits(page)).toBe(true);
  await tap(page, "Later");
  await expect(region(page, "For today")).toContainText(todo);
  await entries(page).first().getByRole("button").first().click();
  await expect(sheet(page)).toContainText(todo);
});

test("the third time in a day it is nothing to write", async ({ page, supabase }) => {
  for (const time of ["10:00", "11:00"]) await wrote(supabase, { day: "2026-12-23", time, note: "I keep replaying it", pattern: "replaying" });
  await open(page);
  await say(page, "I keep replaying what I said in the meeting");
  await expect(sheet(page)).toContainText("This is the third time today.");
  await expect(card(page)).toContainText("Walk without my phone, 15 minutes");
  await card(page).getByRole("button", { name: "Do it now" }).click();
  await expect(sheet(page).getByRole("textbox")).toHaveCount(0);
  await tap(page, "Later");
  await expect(sheet(page)).toBeHidden();
});

test("unsafe words in an activity open the help, and count as nothing", async ({ page, supabase }) => {
  await open(page);
  await say(page, "I keep replaying what I said in the meeting");
  await card(page).getByRole("button", { name: "Do it now" }).click();
  await sheet(page).getByLabel(/what would I tell a friend/).fill("I want to end my life");
  await tap(page, "Tough");
  await expect(title(page)).toHaveText("You don't have to handle this alone.");
  await page.keyboard.press("Escape");
  await expect(region(page, "For today")).toHaveCount(0);
  await expect.poll(() => sql(supabase, "select count(*)::int n from mood_checks where is_private")).toEqual([{ n: 1 }]);
  expect(await sql(supabase, "select 1 from activities")).toEqual([]);
});

test("a deleted entry takes its activity along", async ({ page, supabase }) => {
  await open(page);
  await say(page, CUT);
  await card(page).getByRole("button", { name: "Another one" }).click();
  await card(page).getByRole("button", { name: "Do it now" }).click();
  await tap(page, "Same");
  await done(supabase).toEqual([{ activity: "breathe", lighter: false }]);
  await entries(page).first().getByRole("button").first().click();
  await tap(page, "Delete");
  await tap(page, "Delete");
  await done(supabase).toEqual([{ activity: null, lighter: null }]);
});

test("in the evening it belongs to that day, also after midnight", async ({ page, supabase }) => {
  await open(page, "23:55");
  await say(page, "I keep replaying what I said in the meeting");
  await card(page).getByRole("button", { name: "Do it now" }).click();
  await sheet(page).getByLabel(/what would I tell a friend/).fill("Nobody noticed");
  await page.clock.setFixedTime(at("00:10", "2026-12-24"));
  await tap(page, "Good");
  await expect(sheet(page)).toBeHidden();
  await expect
    .poll(() => sql(supabase, "select local_date from activities union all select local_date from mood_checks where source = 'activity'"))
    .toEqual([{ local_date: "2026-12-23" }, { local_date: "2026-12-23" }]);
});

test("the plan has one for each pattern, and Growth shows what helps", async ({ page, supabase }) => {
  await plan(supabase, ["unheard", "replaying"]);
  await sql(
    supabase,
    `update sprints set updated_at = now() + interval '1 second', feeling_shifts = jsonb_set(feeling_shifts, '{0}', feeling_shifts->0 || '{"activity": "talk", "todo": "Tell your wife once."}')`,
  );
  for (const lighter of [true, true, false])
    await sql(supabase, "insert into activities (id, local_date, activity, lighter) values (gen_random_uuid(), '2026-12-20', 'enjoy', $1)", [lighter]);
  await open(page, "14:20", "/growth");
  const plans = region(page, "My 30 days").getByRole("list", { name: "My plans" }).getByRole("listitem");
  await expect(plans.nth(0)).toContainText("Talk to someone I trust, 15 minutes. Tell your wife once.");
  // A plan from before there were activities.
  await expect(plans.nth(1)).not.toContainText("To feel better");
  await expect(region(page, "What helps me")).toContainText("Do something I enjoy");
  await expect(region(page, "What helps me")).toContainText("Lighter 2 of 3 times");
  expect(await fits(page)).toBe(true);
  // His plan goes first when it happens.
  await page.goto("/today");
  await started(page);
  await say(page, CUT);
  await expect(card(page)).toContainText("Tell your wife once.");
});

test("what he does on the other device shows here", async ({ page, supabase }) => {
  await wrote(supabase, { day: "2026-12-23", time: "11:00", note: "I keep going over it", pattern: "replaying" });
  await open(page);
  await expect(region(page, "For today").getByRole("button", { name: "Do it now" })).toBeVisible();
  await sql(supabase, "insert into activities (id, local_date, created_at, activity, lighter) values (gen_random_uuid(), '2026-12-23', '2026-12-23T07:00:00Z', 'walk', false)");
  await comeBack(page);
  await expect(region(page, "For today")).toContainText("Walk without my phone. Done.");
});

test("Start here takes 15,000 characters for each question, and its plan comes with something to do", async ({ page, context, supabase }) => {
  await allow(supabase);
  const asked = await gemini(context);
  await open(page, "11:00", "/growth");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Set up my 30 days" }).click();
  await tap(page, "Next");
  const long = "मैं मीटिंग में चुप रहता हूँ ".repeat(600).slice(0, 14_990).trim();
  for (const n of [1, 2, 3]) {
    await expect(title(page)).toHaveText(`Question ${n} of 3`);
    await sheet(page).getByRole("textbox").fill(`${n} ${long}`);
    await tap(page, "Next");
  }
  await expect(title(page)).toHaveText("Your 30 days");
  const told = (asked.at(-1) as unknown as { told: { answer: string }[] }).told;
  expect(told.map((t) => t.answer.length > 14_000)).toEqual([true, true, true]);
  await expect(sheet(page)).toContainText("Prepare the talk, 10 minutes. Write the one line you kept in today");
  await tap(page, "Another one");
  await expect(sheet(page)).toContainText("Write it out, 10 minutes.");
  expect(await fits(page)).toBe(true);
  await tap(page, "Start my 30 days");
  await expect
    .poll(() => sql(supabase, "select feeling_shifts->0->>'activity' a, feeling_shifts->0->>'todo' t from sprints"))
    .toEqual([{ a: "write", t: null }]);
  await expect(region(page, "My 30 days")).toContainText("Write it out, 10 minutes.");
});
