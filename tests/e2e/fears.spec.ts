import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { openOnes, pick, say, sheet, tap, title } from "./box";
import { region, type Supabase, wrote } from "./coach";
import { expect, started, test } from "./test";

const ASK = "What do I think will go wrong?";
const HOW = "Did it go as you feared?";
const at = (time: string, day = "2026-12-23") => new Date(`${day}T${time}:00+05:30`);
const sql = (supabase: Supabase, text: string) => supabase.db.as(ANNA).query(text);
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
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
  await expect(title(page)).toHaveText("The meeting is over.");
  await pick(page, "Partly");
  await sheet(page).getByLabel("What happened, and how did I handle it?").fill("They did. I said I would check.");
  await tap(page, "Just close it");
  await expect(openOnes(page)).toHaveCount(0);
  await expect
    .poll(() => sql(supabase, "select mood_check_id m, choice, feared, came_true c, outcome, status from situations where local_date = '2026-12-23'"))
    .toEqual([{ m: null, choice: null, feared: "They will ask about the architecture", c: "partly", outcome: "They did. I said I would check.", status: "closed" }]);
  expect(await sql(supabase, "select 1 from mood_checks")).toEqual([]);
});

test("a meeting that did not happen is gone, words and all", async ({ page, supabase }) => {
  await feared(supabase, { day: "2026-12-22", fear: "I will freeze" });
  await open(page, "10:30");
  await openOnes(page).getByRole("button", { name: "It didn't happen" }).click();
  await expect(openOnes(page)).toHaveCount(0);
  await expect.poll(() => sql(supabase, "select feared, status, deleted_at is not null d from situations")).toEqual([{ feared: null, status: null, d: true }]);
});

test("a tap on the meeting opens its question, not the ways out", async ({ page, supabase }) => {
  await feared(supabase, { day: "2026-12-23", fear: "I will freeze" });
  await open(page, "10:40");
  await openOnes(page).getByRole("button", { name: /I will freeze/ }).click();
  await expect(title(page)).toHaveText("The meeting is over.");
});

test("on a day with a private entry nothing is asked and nothing is shown", async ({ page, supabase }) => {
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
  const pairs = region(page, PAIRS);
  await expect(pairs).toContainText("Did it anyway 2 times. It went as feared once.");
  await expect(pairs.getByRole("listitem")).toContainText(["I will freeze", "He will dismiss it"]);
  await expect(pairs.getByRole("listitem")).toContainText(["As feared: Yes", "As feared: No"]);
  await expect(pairs).not.toContainText("Nobody knows yet");
  expect(await fits(page)).toBe(true);
  // One from an entry opens the entry.
  await pairs.getByRole("button", { name: /He will dismiss it/ }).click();
  await expect(title(page)).toHaveText("Your entry");
});

test("a meeting can be deleted there, with the win from it", async ({ page, supabase }) => {
  const id = await feared(supabase, { day: "2026-12-16", fear: "I will freeze", came: "no", went: "I spoke first" });
  await sql(supabase, `insert into wins (id, local_date, note, situation_id, source) values (gen_random_uuid(), '2026-12-16', 'I spoke first', '${id}', 'suggested')`);
  await open(page, "14:20", "/growth");
  await region(page, PAIRS).getByRole("button", { name: /I will freeze/ }).click();
  await expect(title(page)).toHaveText("Before a meeting");
  await expect(sheet(page)).toContainText("I spoke first");
  await tap(page, "Delete");
  await expect(sheet(page)).toContainText("Delete this for good? The win you kept from it goes too.");
  await tap(page, "Delete");
  await expect(sheet(page)).toBeHidden();
  await expect(region(page, PAIRS)).toHaveCount(0);
  await expect
    .poll(() => sql(supabase, "select feared, outcome from situations union all select note, note from wins"))
    .toEqual([{ feared: null, outcome: null }, { feared: null, outcome: null }]);
});

test("nothing answered yet: no section, and Me says when it comes", async ({ page, supabase }) => {
  await feared(supabase, { day: "2026-12-22", fear: "I will freeze" });
  await open(page, "14:20", "/growth");
  await expect(region(page, "Wins")).toBeVisible();
  await expect(region(page, PAIRS)).toHaveCount(0);
  await page.goto("/me");
  await expect(page.getByText("After you said how one fear went")).toBeVisible();
});

test("a long fear stays inside the page", async ({ page, supabase }) => {
  const word = "verylongword".repeat(20);
  await feared(supabase, { day: "2026-12-16", fear: word, came: "no", went: word });
  await open(page, "14:20", "/growth");
  await expect(region(page, PAIRS)).toBeVisible();
  expect(await fits(page)).toBe(true);
});
