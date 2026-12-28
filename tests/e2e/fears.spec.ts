import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { comeBack, look, openOnes, pick, row, say, sheet, tap, title } from "./box";
import { type Supabase, wrote } from "./coach";
import { expect, started, test } from "./test";

const ASK = "What do I think will go wrong?";
const HOW = "Did it go as you feared?";
const at = (time: string, day = "2026-12-23") => new Date(`${day}T${time}:00+05:30`);
const sql = (supabase: Supabase, text: string) => supabase.db.as(ANNA).query(text);
/** Neither the page nor an open dialog can be moved sideways. */
const fits = (page: Page) =>
  page.evaluate(() => [document.documentElement, ...document.querySelectorAll("dialog[open]")].every((e) => e.scrollWidth <= e.clientWidth));
const LONG = "verylongword".repeat(20);
async function open(page: Page, time = "14:20", place = "/today") {
  await page.clock.install({ time: at(time) });
  await page.goto(place);
  await started(page);
}
/** Something he feared on that day, and how it went. Without an entry it was a meeting. */
async function feared(
  supabase: Supabase,
  { day, fear, came = null, went = null, entry = null, choice = "say" }: { day: string; fear: string | null; came?: string | null; went?: string | null; entry?: string | null; choice?: string | null },
) {
  const closed = came || went;
  const [{ id }] = (await supabase.db.as(ANNA).query(
    `insert into situations (id, local_date, created_at, updated_at, mood_check_id, note, choice, words, due_on, status, closed_at, outcome, feared, came_true, is_private)
     values (gen_random_uuid(), $1, $2, $2, $3, $4, $5, $6, $1, $7, $8, $9, $10, $11, false) returning id`,
    [day, `${day}T05:00:00Z`, entry, entry && "They cut me off", entry && choice, entry && "Let me finish.", closed ? "closed" : "open", closed ? `${day}T09:00:00Z` : null, went, fear, came],
  )) as { id: string }[];
  return id;
}
async function cutOff(supabase: Supabase, day: string) {
  return wrote(supabase, { day, time: "10:20", note: "They cut me off", pattern: "unheard" });
}
/** From an entry to the page after his words are saved. */
async function plan(page: Page, words = "Let me finish, please.") {
  await say(page, "He cut me off three times in the review");
  await tap(page, "Say it");
  await sheet(page).getByLabel("Your words").fill(words);
  await tap(page, "Save");
  await expect(title(page)).toHaveText("Saved.");
}

test("before he says it: what could go wrong, kept with what he wants to say", async ({ page, supabase }) => {
  await open(page);
  await plan(page);
  await sheet(page).getByLabel(ASK).fill("He will dismiss it");
  await tap(page, "Done");
  await expect(sheet(page)).toBeHidden();
  await expect(openOnes(page)).toContainText(["Let me finish, please."]);
  await expect
    .poll(() => sql(supabase, "select words, feared, came_true, status from situations"))
    .toEqual([{ words: "Let me finish, please.", feared: "He will dismiss it", came_true: null, status: "open" }]);
});

test("it can be skipped, and then nothing about it is asked later", async ({ page, supabase }) => {
  await open(page);
  await plan(page);
  await tap(page, "Done");
  await expect(sheet(page)).toBeHidden();
  await page.clock.fastForward("02:00:00");
  await openOnes(page).getByRole("button", { name: "Yes" }).click();
  await expect(sheet(page).getByLabel("How did it go?")).toBeVisible();
  await expect(sheet(page).getByRole("group", { name: HOW })).toHaveCount(0);
  await tap(page, "Just close it");
  await expect.poll(() => sql(supabase, "select status, feared, came_true from situations")).toEqual([{ status: "closed", feared: null, came_true: null }]);
});

test("after it: did it go as feared, and what happened", async ({ page, supabase }) => {
  const entry = await cutOff(supabase, "2026-12-22");
  await feared(supabase, { day: "2026-12-22", fear: "He will dismiss it", entry });
  await open(page, "10:30");
  await openOnes(page).getByRole("button", { name: "Yes" }).click();
  await expect(title(page)).toHaveText("You said it.");
  await expect(sheet(page)).toContainText("He will dismiss it");
  await expect(sheet(page).getByLabel("What happened?")).toBeVisible();
  await pick(page, "Yes");
  await expect(sheet(page).getByLabel("What happened, and how did I handle it?")).toBeVisible();
  await pick(page, "No");
  await sheet(page).getByLabel("What happened?").fill("He asked for the numbers");
  expect(await fits(page)).toBe(true);
  await tap(page, "Keep it as a win");
  await expect(sheet(page)).toBeHidden();
  await expect
    .poll(() => sql(supabase, "select s.status, s.came_true, s.outcome, w.note from situations s join wins w on w.situation_id = s.id"))
    .toEqual([{ status: "closed", came_true: "no", outcome: "He asked for the numbers", note: "He asked for the numbers" }]);
});

test("when he hesitates again he sees his own proof", async ({ page, supabase }) => {
  const [a, b, c] = [await cutOff(supabase, "2026-12-15"), await cutOff(supabase, "2026-12-16"), await cutOff(supabase, "2026-12-17")];
  await feared(supabase, { day: "2026-12-15", fear: "He will dismiss it", came: "no", went: "He asked for the numbers", entry: a });
  await feared(supabase, { day: "2026-12-16", fear: "She will be angry", came: "yes", went: "She was. I stayed calm.", entry: b });
  await feared(supabase, { day: "2026-12-17", fear: null, went: "Fine", entry: c });
  const today = await cutOff(supabase, "2026-12-22");
  await feared(supabase, { day: "2026-12-22", fear: null, entry: today });
  await open(page);
  // One line where he can still say "Not yet".
  await expect(openOnes(page)).toContainText("Did it anyway 2 times. It went as feared once.");
  await say(page, "He cut me off three times in the review");
  await expect(sheet(page)).not.toContainText("Did it anyway");
  await tap(page, "Say it");
  const proof = sheet(page).getByRole("region", { name: "From before" });
  await expect(proof).toContainText("He will dismiss it");
  await expect(proof).toContainText("He asked for the numbers");
  await expect(proof).toContainText("Did it anyway 2 times. It went as feared once.");
  await expect(proof).not.toContainText("She will be angry");
  expect(await fits(page)).toBe(true);
});

test("without any proof yet there is no empty box", async ({ page }) => {
  await open(page);
  await say(page, "He cut me off three times in the review");
  await tap(page, "Do one thing");
  await expect(sheet(page).getByLabel("Your one thing")).toBeVisible();
  await expect(sheet(page).getByRole("region", { name: "From before" })).toHaveCount(0);
});

test("before a meeting: breathe, then the fear, and later how it went", async ({ page, supabase }) => {
  await feared(supabase, { day: "2026-12-15", fear: "I will freeze", came: "no", went: "I spoke first" });
  await open(page, "11:00");
  await page.getByRole("button", { name: "Take a moment" }).click();
  await tap(page, "30 seconds before a meeting");
  await expect(sheet(page).getByLabel(ASK)).toHaveCount(0);
  await page.clock.runFor(31_000);
  await expect(sheet(page).getByRole("status")).toHaveText("Ready.");
  await expect(sheet(page).getByRole("region", { name: "From before" })).toContainText("I spoke first");
  await sheet(page).getByLabel(ASK).fill("They will ask about the architecture");
  await tap(page, "Done");
  await expect(sheet(page)).toHaveCount(0);
  await expect(openOnes(page)).toContainText(["Before a meeting"]);
  await expect(openOnes(page)).toContainText(["They will ask about the architecture"]);
  await expect(openOnes(page).getByRole("button", { name: "Not yet" })).toHaveCount(0);
  await page.clock.fastForward("01:30:00");
  await expect(openOnes(page)).toContainText("Is the meeting over?");
  await openOnes(page).getByRole("button", { name: "Yes", exact: true }).click();
  await expect(title(page)).toHaveText("How did the meeting go?");
  await pick(page, "Partly");
  await sheet(page).getByLabel("What happened, and how did I handle it?").fill("They did. I said I would check.");
  await tap(page, "Just close it");
  await expect(openOnes(page)).toHaveCount(0);
  await expect
    .poll(() => sql(supabase, "select mood_check_id m, choice, feared, came_true c, outcome, status from situations where local_date = '2026-12-23'"))
    .toEqual([{ m: null, choice: null, feared: "They will ask about the architecture", c: "partly", outcome: "They did. I said I would check.", status: "closed" }]);
  expect(await sql(supabase, "select 1 from mood_checks")).toEqual([]);
});

test("a fear is kept when he closes the page without Done, but never unsafe words", async ({ page, supabase }) => {
  await open(page);
  await plan(page);
  await sheet(page).getByLabel(ASK).fill("I want to kill myself");
  await tap(page, "Close");
  await expect(sheet(page)).toBeHidden();
  await openOnes(page).getByRole("button").first().click();
  await tap(page, "Say it");
  await tap(page, "Save");
  await expect(sheet(page).getByLabel(ASK)).toHaveValue("I want to kill myself");
  await expect.poll(() => sql(supabase, "select feared from situations")).toEqual([{ feared: null }]);
  await sheet(page).getByLabel(ASK).fill("He will dismiss it");
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toBeHidden();
  await expect.poll(() => sql(supabase, "select feared from situations")).toEqual([{ feared: "He will dismiss it" }]);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => key.includes("draft")))).toEqual([]);
});

test("what he typed before one meeting is not there before one on the next day", async ({ page }) => {
  const before = async () => {
    await page.getByRole("button", { name: "Take a moment" }).click();
    await tap(page, "30 seconds before a meeting");
    await page.clock.runFor(31_000);
  };
  await open(page);
  await before();
  await sheet(page).getByLabel(ASK).fill("I will freeze");
  await tap(page, "Close");
  await before();
  await expect(sheet(page).getByLabel(ASK)).toHaveValue("I will freeze");
  await tap(page, "Close");
  await page.clock.setFixedTime(at("14:20", "2026-12-24"));
  await page.reload();
  await started(page);
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).filter((key) => key.includes("draft")))).toEqual([]);
});

test("a meeting that did not happen is gone, words and all", async ({ page, supabase }) => {
  await feared(supabase, { day: "2026-12-22", fear: "I will freeze" });
  await open(page, "10:30");
  await openOnes(page).getByRole("button", { name: "It didn't happen" }).click();
  await expect(openOnes(page)).toHaveCount(0);
  await expect.poll(() => sql(supabase, "select feared, status, deleted_at is not null d from situations")).toEqual([{ feared: null, status: null, d: true }]);
});

test("a tap on the meeting opens its question, and from there it can go again", async ({ page, supabase }) => {
  await feared(supabase, { day: "2026-12-23", fear: "I will freeze" });
  await open(page, "10:40");
  await openOnes(page).getByRole("button", { name: /I will freeze/ }).click();
  await expect(title(page)).toHaveText("How did the meeting go?");
  await tap(page, "It didn't happen");
  await expect(sheet(page)).toBeHidden();
  await expect(openOnes(page)).toHaveCount(0);
  await expect.poll(() => sql(supabase, "select feared, deleted_at is not null d from situations")).toEqual([{ feared: null, d: true }]);
});

test("a fear is never closed without its answer", async ({ page, supabase }) => {
  const entry = await cutOff(supabase, "2026-12-22");
  await feared(supabase, { day: "2026-12-22", fear: LONG, entry });
  await open(page, "10:30");
  expect(await fits(page)).toBe(true);
  await openOnes(page).getByRole("button", { name: "Yes" }).click();
  await sheet(page).getByLabel("What happened?").fill("He nodded");
  await expect(sheet(page).getByRole("button", { name: "It didn't happen" })).toHaveCount(0);
  for (const name of ["Keep it as a win", "Just close it"]) await expect(sheet(page).getByRole("button", { name })).toBeDisabled();
  expect(await fits(page)).toBe(true);
  await pick(page, "No");
  await tap(page, "Just close it");
  await expect.poll(() => sql(supabase, "select status, came_true, outcome from situations")).toEqual([{ status: "closed", came_true: "no", outcome: "He nodded" }]);
});

test("a fear can be taken back, and a second tap changes nothing", async ({ page, supabase }) => {
  await open(page);
  await plan(page);
  await sheet(page).getByLabel(ASK).fill("x".repeat(15_001));
  await expect(sheet(page).getByRole("button", { name: "Done" })).toBeDisabled();
  await sheet(page).getByLabel(ASK).fill("He will dismiss it");
  await sheet(page).getByRole("button", { name: "Done" }).dblclick();
  await expect(sheet(page)).toBeHidden();
  await expect.poll(() => sql(supabase, "select feared from situations")).toEqual([{ feared: "He will dismiss it" }]);
  await openOnes(page).getByRole("button").first().click();
  await tap(page, "Say it");
  await tap(page, "Save");
  await expect(sheet(page).getByLabel(ASK)).toHaveValue("He will dismiss it");
  await sheet(page).getByLabel(ASK).fill("");
  await tap(page, "Done");
  await expect.poll(() => sql(supabase, "select feared from situations")).toEqual([{ feared: null }]);
});

test("when the entry is deleted on the other device while he answers, the page closes", async ({ page, supabase }) => {
  const entry = await cutOff(supabase, "2026-12-22");
  await feared(supabase, { day: "2026-12-22", fear: "He will dismiss it", entry });
  await open(page, "10:30");
  await openOnes(page).getByRole("button", { name: "Yes" }).click();
  await sheet(page).getByLabel("What happened?").fill("He nod");
  const blank = (table: string, fields: string) =>
    sql(supabase, `update ${table} set ${fields.split(" ").map((f) => `${f} = null`)}, deleted_at = now(), updated_at = now()`);
  await blank("situations", "mood_check_id note choice words due_on status closed_at outcome feared came_true is_private");
  await blank("mood_checks", "side emotion note source review is_private");
  await comeBack(page);
  await expect(sheet(page)).toBeHidden();
  await expect(openOnes(page)).toHaveCount(0);
});

test("on a day with a private entry nothing is asked, and there is no proof", async ({ page, supabase }) => {
  const entry = await cutOff(supabase, "2026-12-15");
  await feared(supabase, { day: "2026-12-15", fear: "He will dismiss it", came: "no", went: "He asked for the numbers", entry });
  await feared(supabase, { day: "2026-12-22", fear: "I will freeze" });
  await open(page, "11:00");
  await say(page, "I want to end my life");
  await tap(page, "Done");
  await expect(openOnes(page).getByRole("button", { name: "Not yet" })).toHaveCount(0);
  await openOnes(page).getByRole("button", { name: /I will freeze/ }).click();
  await expect(sheet(page)).toContainText("No advice today.");
  await tap(page, "Close");
  await page.getByRole("button", { name: "Take a moment" }).click();
  await tap(page, "30 seconds before a meeting");
  await page.clock.runFor(31_000);
  await expect(sheet(page).getByRole("status")).toHaveText("Ready.");
  await expect(sheet(page).getByLabel(ASK)).toHaveCount(0);
  await expect(sheet(page)).not.toContainText("Did it anyway");
  await page.goto("/growth");
  await expect(row(page, "Wins")).toBeVisible();
  await expect(page.getByText("Did it anyway")).toHaveCount(0);
});

test("unsafe words as a fear get human help, and are kept nowhere else", async ({ page, supabase }) => {
  await open(page);
  await plan(page);
  await sheet(page).getByLabel(ASK).fill("They will hate me and I want to kill myself");
  await tap(page, "Done");
  await expect(title(page)).toHaveText("You don't have to handle this alone.");
  await tap(page, "Done");
  await expect(sheet(page)).toBeHidden();
  await expect.poll(() => sql(supabase, "select 1 from mood_checks where is_private")).toHaveLength(1);
  expect(JSON.stringify(await sql(supabase, "select * from situations"))).not.toContain("kill");
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("kill");
});


const PAIRS = "What I feared, what happened";

test("Growth shows the pairs, and only what he answered", async ({ page, supabase }) => {
  const entry = await cutOff(supabase, "2026-12-15");
  await feared(supabase, { day: "2026-12-15", fear: "He will dismiss it", came: "no", went: "He asked for the numbers", entry });
  await feared(supabase, { day: "2026-12-16", fear: "I will freeze", came: "yes", went: "I did, for a moment" });
  await feared(supabase, { day: "2026-12-17", fear: "Nobody knows yet" });
  await open(page, "14:20", "/growth");
  await expect(row(page, PAIRS)).toContainText("Did it anyway 2 times. It went as feared once.");
  const pairs = await look(page, PAIRS);
  await expect(pairs).toContainText("Did it anyway 2 times. It went as feared once.");
  await expect(pairs.getByRole("listitem")).toContainText(["I will freeze", "He will dismiss it"]);
  await expect(pairs.getByRole("listitem")).toContainText(["As feared: Yes", "As feared: No"]);
  await expect(pairs).not.toContainText("Nobody knows yet");
  expect(await fits(page)).toBe(true);
  // Read in full, and from there to the entry it belongs to.
  await pairs.getByRole("button", { name: /He will dismiss it/ }).click();
  await expect(sheet(page)).toContainText("He asked for the numbers");
  await expect(sheet(page).getByRole("button", { name: "Delete" })).toHaveCount(0);
  await tap(page, "Open the entry");
  await expect(title(page)).toHaveText("Your entry");
  await tap(page, "Delete");
  await expect(sheet(page)).toContainText("Delete this for good? What you feared about it goes too.");
  await tap(page, "Delete");
  await expect(title(page)).toHaveText(PAIRS);
  await expect(pairs.getByRole("listitem")).toHaveCount(1);
});

test("a meeting can be deleted there, with the win from it", async ({ page, supabase }) => {
  const id = await feared(supabase, { day: "2026-12-16", fear: "I will freeze", came: "no", went: "I spoke first" });
  await sql(supabase, `insert into wins (id, local_date, note, situation_id, source) values (gen_random_uuid(), '2026-12-16', 'I spoke first', '${id}', 'suggested')`);
  await open(page, "14:20", "/growth");
  await look(page, PAIRS);
  await tap(page, /I will freeze/);
  await expect(sheet(page)).toContainText("I spoke first");
  await tap(page, "Delete");
  await expect(sheet(page)).toContainText("Delete this for good? The win you kept from it goes too.");
  await tap(page, "Delete");
  // The last pair is gone, and its page with it.
  await expect(sheet(page)).toBeHidden();
  await expect(row(page, PAIRS)).toHaveCount(0);
  await expect
    .poll(() => sql(supabase, "select feared, outcome from situations union all select note, note from wins"))
    .toEqual([{ feared: null, outcome: null }, { feared: null, outcome: null }]);
});

test("nothing answered yet: no section, and Me says when it comes", async ({ page, supabase }) => {
  await feared(supabase, { day: "2026-12-22", fear: "I will freeze" });
  await open(page, "14:20", "/growth");
  await expect(row(page, "Wins")).toBeVisible();
  await expect(row(page, PAIRS)).toHaveCount(0);
  await page.goto("/me");
  await expect(page.getByText("After you said how one fear went")).toBeVisible();
});

test("a long fear stays inside the page, everywhere", async ({ page, supabase }) => {
  await feared(supabase, { day: "2026-12-16", fear: LONG, came: "no", went: LONG });
  await open(page, "14:20", "/growth");
  const pairs = await look(page, PAIRS);
  expect(await fits(page)).toBe(true);
  await pairs.getByRole("listitem").getByRole("button").click();
  await expect(sheet(page)).toContainText(LONG);
  expect(await fits(page)).toBe(true);
  await page.goto("/today");
  await say(page, "He cut me off three times in the review");
  await tap(page, "Say it");
  await expect(sheet(page).getByRole("region", { name: "From before" })).toContainText(LONG);
  expect(await fits(page)).toBe(true);
});

test("the pairs stand in the order of their dates", async ({ page, supabase }) => {
  const late = await feared(supabase, { day: "2026-12-10", fear: "Answered late", came: "no", went: "Fine" });
  await sql(supabase, `update situations set closed_at = '2026-12-20T09:00:00Z', updated_at = '2026-12-20T09:00:00Z' where id = '${late}'`);
  await feared(supabase, { day: "2026-12-15", fear: "Answered soon", came: "no", went: "Fine" });
  await open(page, "14:20", "/growth");
  await expect((await look(page, PAIRS)).getByRole("listitem")).toContainText(["Sunday 20 December", "Tuesday 15 December"]);
});
