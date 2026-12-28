import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { ANSWERS } from "../unit/coach/ask-samples";
import { box, comeBack, entries, look, openOnes, plus, row, say, sheet, tap, title } from "./box";
import { allow, answered, gemini, plan, region, type Supabase, wrote } from "./coach";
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

test("The AI's comes first, in its own words, also in Today and on the entry", async ({ page, context, supabase }) => {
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
  await expect(row(page, "What helps me")).toContainText("Do something I enjoy");
  const helps = await look(page, "What helps me");
  await expect(helps).toContainText("Lighter 2 of 3 times");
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

test("a plan reads three answers of 15,000 characters, and comes with something to do", async ({ page, context, supabase }) => {
  const long = "मैं मीटिंग में चुप रहता हूँ ".repeat(600).slice(0, 14_990).trim();
  for (const n of [1, 2, 3]) await answered(supabase, n, `Question ${n}?`, `${n} ${long}`);
  const asked = await gemini(context);
  await open(page, "11:00", "/growth");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Set up my 30 days" }).click();
  await tap(page, "Later");
  await tap(page, "Next");
  await expect(title(page)).toHaveText("Where you stand");
  await tap(page, "Next");
  await expect(title(page)).toHaveText("Your 30 days");
  const { known } = asked.find((a) => a.kind === "month") as unknown as { known: { told: { answer: string }[] } };
  expect(known.told.map((t) => t.answer.length > 14_000)).toEqual([true, true, true]);
  const speaking = sheet(page).getByRole("group", { name: "Speaking up" });
  await expect(speaking).toContainText("Prepare the talk, 10 minutes. Write the one line you kept in today");
  await speaking.getByRole("button", { name: "Another one" }).click();
  await expect(speaking).toContainText("Write it out, 10 minutes.");
  expect(await fits(page)).toBe(true);
  await tap(page, "Start my 30 days");
  await expect
    .poll(() => sql(supabase, "select feeling_shifts->0->>'activity' a, feeling_shifts->0->>'todo' t from sprints"))
    .toEqual([{ a: "write", t: null }]);
  await expect(region(page, "My 30 days")).toContainText("Write it out, 10 minutes.");
});

/** An entry as his other device saves it. */
const fromElsewhere = (supabase: Supabase, fields: { day?: string; time: string; side?: string; note: string; source?: string; isPrivate?: boolean; review?: object }) => {
  const { day = "2026-12-23", time, side = "tough", note, source = "check", isPrivate = false, review = null } = fields;
  return sql(
    supabase,
    `insert into mood_checks (id, local_date, created_at, updated_at, side, emotion, note, source, is_private, review)
     values (gen_random_uuid(), $1, $2, $2, $3, 'Calm', $4, $5, $6, $7) returning id`,
    [day, at(time, day).toISOString(), side, note, source, isPrivate, review && JSON.stringify(review)],
  ) as Promise<{ id: string }[]>;
};
const blank = { pattern: null, place: null, strength: 1, step: null, lighter: null };
const friend = (page: Page) => sheet(page).getByLabel(/what would I tell a friend/);

test("writing about an entry he keeps here stays here too, also that he did it", async ({ page, context, supabase }) => {
  await allow(supabase);
  const asked = await gemini(context);
  await open(page);
  await page.waitForLoadState("networkidle");
  await plus(page).click();
  await box(page).fill("I keep replaying what I said in the meeting");
  await sheet(page).getByText("Keep this one here").click();
  await tap(page, "Tough");
  await card(page).getByRole("button", { name: "Do it now" }).click();
  await expect(sheet(page).getByRole("checkbox", { name: "Keep this one here" })).toBeChecked();
  await friend(page).fill("The secret is that I froze");
  await tap(page, "Good");
  await expect(sheet(page)).toBeHidden();
  await done(supabase).toEqual([{ activity: "write", lighter: true }]);
  await say(page, "Vikram cut me off in the review");
  await expect.poll(() => asked.filter((a) => a.kind === "tough").length).toBe(1);
  expect(JSON.stringify(asked)).not.toMatch(/secret|replaying what/);
  expect(asked.at(-1)).toMatchObject({ known: { lifted: [] } });
});

test("half a text about one thing never turns up under another", async ({ page, supabase }) => {
  await open(page, "11:00", "/today");
  await say(page, "I keep replaying what I said in the meeting");
  await card(page).getByRole("button", { name: "Do it now" }).click();
  await friend(page).fill("Half a thought about the meeting");
  await page.keyboard.press("Escape");
  await say(page, "I keep replaying the call with my sister");
  await card(page).getByRole("button", { name: "Do it now" }).click();
  await expect(friend(page)).toHaveValue("");
  await page.keyboard.press("Escape");
  // Deleted, it leaves nothing behind.
  const drafts = () => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("unnati:draft:todo:")).length);
  expect(await drafts()).toBe(1);
  await entries(page).last().getByRole("button").first().click();
  await tap(page, "Delete");
  await tap(page, "Delete");
  await expect(sheet(page)).toBeHidden();
  await expect.poll(drafts).toBe(0);
  await done(supabase).toEqual([]);
});

test("one that is for the day leaves no text behind on the next", async ({ page, supabase }) => {
  await wrote(supabase, { day: "2026-12-22", time: "11:00", note: "I am not good enough for this", pattern: "not_enough" });
  await open(page);
  const proof = sheet(page).getByLabel(/three things I have done/);
  await region(page, "For today").getByRole("button", { name: "Do it now" }).click();
  await proof.fill("Half a thought");
  await page.keyboard.press("Escape");
  await region(page, "For today").getByRole("button", { name: "Do it now" }).click();
  await expect(proof).toHaveValue("Half a thought");
  await page.keyboard.press("Escape");
  // An answer in the look back on his week is named by its Sunday, and waits longer than a day.
  const week = "unnati:draft:sunday:2026-12-20:How was your week?";
  await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ text: "Half an answer", from: "" })), week);
  await page.clock.setFixedTime(at("09:00", "2026-12-24"));
  await page.reload();
  await started(page);
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("unnati:draft:")))).toEqual([week]);
});

test("something hard that felt lighter after writing is not the good thing to remember", async ({ page, supabase }) => {
  await sql(supabase, "insert into good_things (id, local_date, created_at, note) values (gen_random_uuid(), '2026-12-22', '2026-12-22T05:00:00Z', 'Tea with my wife')");
  await fromElsewhere(supabase, { day: "2026-12-22", time: "20:00", side: "good", note: "He shouted at me in front of everyone", source: "activity", review: blank });
  await open(page, "10:00");
  await expect(region(page, "Good morning")).toContainText("Tea with my wife");
  await expect(region(page, "Good morning")).not.toContainText("shouted");
});

test("what he wrote to feel better is no win, and has no second round on its page", async ({ page, supabase }) => {
  await fromElsewhere(supabase, { time: "10:00", side: "good", note: "Lighter now", source: "activity", review: { ...blank, reply: { ...ANSWERS.good, win: true } } });
  await fromElsewhere(supabase, { time: "11:00", note: "Still heavy", source: "activity", review: { ...blank, reply: ANSWERS.tough } });
  await open(page);
  await expect(entries(page)).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Keep it as a win" })).toHaveCount(0);
  await entries(page).first().getByRole("button").first().click();
  await expect(sheet(page)).toContainText("What happened");
  await expect(sheet(page)).not.toContainText("To feel better");
});

test("a private entry from the other device: no advice, but his words stay in front of him", async ({ page, supabase }) => {
  await open(page);
  await say(page, "I keep replaying what I said in the meeting");
  await card(page).getByRole("button", { name: "Do it now" }).click();
  await friend(page).fill("Half a thought");
  await fromElsewhere(supabase, { time: "14:21", note: "Something private", isPrivate: true });
  await comeBack(page);
  await expect(region(page, "For today")).toHaveCount(0);
  await expect(friend(page)).toHaveValue("Half a thought");
  await tap(page, "Tough");
  await expect(title(page)).toHaveText("Saved.");
  await expect(sheet(page)).toContainText("No advice today.");
});

test("the box is ready to write in, and two quick taps count once", async ({ page, supabase }) => {
  await open(page);
  await say(page, "I keep replaying what I said in the meeting");
  await card(page).getByRole("button", { name: "Do it now" }).click();
  await expect(friend(page)).toBeFocused();
  await sheet(page).getByRole("button", { name: "Good", exact: true }).evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
  });
  await expect(sheet(page)).toBeHidden();
  await comeBack(page);
  await done(supabase).toEqual([{ activity: "write", lighter: true }]);
});

test("an entry that turns private, or is deleted elsewhere, takes its activity along", async ({ page, supabase }) => {
  await open(page);
  await say(page, CUT);
  await card(page).getByRole("button", { name: "Another one" }).click();
  await card(page).getByRole("button", { name: "Do it now" }).click();
  await tap(page, "Same");
  await done(supabase).toEqual([{ activity: "breathe", lighter: false }]);
  await entries(page).first().getByRole("button").first().click();
  await sheet(page).getByLabel("Your words").fill("I want to end my life");
  await tap(page, "Save");
  await done(supabase).toEqual([{ activity: null, lighter: null }]);
});

test("an entry the older app deleted takes its activity along", async ({ page, supabase }) => {
  const id = await wrote(supabase, { day: "2026-12-23", time: "11:00", note: "I keep going over it", pattern: "replaying" });
  await sql(supabase, "insert into activities (id, local_date, created_at, activity, lighter, mood_check_id) values (gen_random_uuid(), '2026-12-23', '2026-12-23T07:00:00Z', 'walk', true, $1)", [id]);
  await open(page);
  await expect(region(page, "For today")).toContainText("Walk without my phone. Done");
  await sql(
    supabase,
    "update mood_checks set side = null, emotion = null, note = null, source = null, review = null, is_private = null, updated_at = now(), deleted_at = now()",
  );
  await comeBack(page);
  await done(supabase).toEqual([{ activity: null, lighter: null }]);
});
