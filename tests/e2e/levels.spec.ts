import type { Page } from "@playwright/test";
import { STATEMENTS } from "../../src/lib/coach/traits";
import { ANNA } from "../db/harness.ts";
import { comeBack, entries, note, sheet, tap, title } from "./box";
import { abilities, allow, gemini, nobody, plan, proof, region, settings, startEvening, type Supabase, wrote } from "./coach";
import { expect, started, test } from "./test";

const TODAY = "2026-12-23"; // a Wednesday
const at = (time: string, day = TODAY) => new Date(`${day}T${time}:00+05:30`);
const sql = (supabase: Supabase, text: string, params?: unknown[]) => supabase.db.as(ANNA).query(text, params);
const fits = (page: Page) =>
  page.evaluate(() => [document.documentElement, ...document.querySelectorAll("dialog[open]")].every((e) => e.scrollWidth <= e.clientWidth));
async function open(page: Page, path = "/growth", time = "14:20") {
  await page.clock.install({ time: at(time) });
  await page.goto(path);
  await started(page);
}
const levels = (page: Page) => region(page, "My levels");
const one = (page: Page, name: string) => levels(page).getByRole("button", { name: new RegExp(`^${name}`) });
/** Entries on these days, each showing that level of staying calm. */
async function shown(supabase: Supabase, days: string[], level = 3) {
  for (const day of days) await proof(supabase, await wrote(supabase, { day, time: "15:00", note: `I waited before I answered, on ${day}`, pattern: "unheard" }), "calm", level, day);
}

test("where he stands, the two in his plan first, and what the next level needs", async ({ page, supabase }) => {
  await plan(supabase); // its pattern asks for staying calm
  await abilities(supabase, { close: [2, "2026-12-14"], calm: [2, "2026-12-14"] });
  await shown(supabase, ["2026-12-20", "2026-12-21"]);
  await open(page);
  await expect(levels(page).getByRole("listitem")).toHaveCount(2);
  await expect(levels(page).getByRole("listitem").first()).toContainText("Staying calm");
  await expect(one(page, "Staying calm")).toContainText("Level 2");
  await expect(one(page, "Staying calm")).toContainText("I notice it while it happens");
  await expect(one(page, "Staying calm")).toContainText("In my 30 days. 2 of 3 days for level 3");
  await expect(one(page, "Staying close")).toContainText("0 of 3 weeks for level 3"); // it speaks of weeks
  await expect(one(page, "Staying close")).not.toContainText("In my 30 days");
  expect(await fits(page)).toBe(true);

  await one(page, "Staying calm").click();
  await expect(title(page)).toHaveText("Staying calm");
  await expect(sheet(page).getByRole("listitem").filter({ hasText: "I notice it while it happens" })).toHaveAttribute("aria-current", "true");
  const moments = sheet(page).getByRole("region", { name: "Moments that show it" });
  await expect(moments.getByRole("listitem")).toHaveCount(2);
  await expect(moments).toContainText("I waited before I answered, on 2026-12-21");
  expect(await fits(page)).toBe(true);
  // He has the last word about each of them, and can take that back.
  await moments.getByRole("listitem").first().getByRole("button", { name: "No, that wasn't it" }).click();
  await expect(moments.getByRole("listitem")).toHaveCount(1);
  await expect(sheet(page)).toContainText("1 of 3 days for level 3.");
  await expect.poll(() => sql(supabase, "select count(*)::int n from proofs where mine is false")).toEqual([{ n: 1 }]);
  await tap(page, "Undo");
  await expect(moments.getByRole("listitem")).toHaveCount(2);
  await expect.poll(() => sql(supabase, "select count(*)::int n from proofs where mine is false")).toEqual([{ n: 0 }]);
  // From a moment to its entry.
  await moments.getByRole("button", { name: /on 2026-12-21/ }).click();
  await expect(sheet(page).getByLabel("Your words")).toHaveValue("I waited before I answered, on 2026-12-21");
});

test("he sets a level himself, and his own days count anew from there", async ({ page, supabase, otherDevice }) => {
  await abilities(supabase, { calm: [2, "2026-12-14"] });
  await shown(supabase, ["2026-12-20", "2026-12-21"], 4);
  await open(page);
  await one(page, "Staying calm").click();
  await tap(page, "Set it myself");
  await sheet(page).getByRole("radio", { name: "I pause before I answer" }).click({ force: true });
  await expect(sheet(page).getByRole("listitem").filter({ hasText: "I pause before I answer" })).toHaveAttribute("aria-current", "true");
  await expect(sheet(page)).toContainText("0 of 3 weeks for level 4.");
  await expect.poll(() => sql(supabase, "select abilities a from app_settings")).toEqual([{ a: { calm: { level: 3, since: TODAY } } }]);
  const other = await otherDevice();
  await open(other, "/growth", "14:25");
  await expect(one(other, "Staying calm")).toContainText("Level 3");
});

test("the third day brings the next level, said once on Today, and never on a new device", async ({ page, supabase, otherDevice }) => {
  await abilities(supabase, { calm: [2, "2026-12-14"] });
  await shown(supabase, ["2026-12-20", "2026-12-21"]);
  await open(page, "/today");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("unnati:levels-seen"))).toBe('{"calm":2}');
  const line = page.getByRole("button", { name: "Staying calm: level 3" });
  await expect(line).toHaveCount(0);
  await shown(supabase, ["2026-12-22"]);
  await comeBack(page);
  await expect(line).toBeVisible();
  await line.click();
  await expect(one(page, "Staying calm")).toContainText("Level 3");
  await page.goto("/today");
  await started(page);
  await expect(entries(page).or(page.getByRole("region", { name: "For today" })).first()).toBeVisible();
  await expect(line).toHaveCount(0);
  const other = await otherDevice();
  await open(other, "/today", "14:25");
  await expect.poll(() => other.evaluate(() => localStorage.getItem("unnati:levels-seen"))).toBe('{"calm":3}');
  await expect(other.getByRole("button", { name: "Staying calm: level 3" })).toHaveCount(0);
});

test("hard days ask for care, and never take a level away", async ({ page, supabase }) => {
  await abilities(supabase, { calm: [3, "2026-12-01"] });
  await shown(supabase, ["2026-12-20", "2026-12-21", "2026-12-22"], 1);
  await open(page);
  await expect(one(page, "Staying calm")).toContainText("Level 3");
  await expect(one(page, "Staying calm")).toContainText("Needs care");
});

test("a level comes from what he wrote, when the day is closed, and goes with the entry", async ({ page, context, supabase }) => {
  await allow(supabase);
  await abilities(supabase, { speak_up: [2, "2026-12-14"] });
  await gemini(context);
  await open(page, "/today", "21:05");
  await note(page, "I told Rahul the same evening that it bothered me");
  await startEvening(page);
  await tap(page, "Skip");
  await expect.poll(() => sql(supabase, "select ability, level, mine from proofs")).toEqual([{ ability: "speak_up", level: 3, mine: null }]);
  // It is not part of the advice on the card.
  await expect.poll(() => sql(supabase, "select coach ? 'proofs' p from daily_cards where coach is not null")).toEqual([{ p: false }]);
  await tap(page, "Close");
  // Deleted by the older app, which does not know this table.
  await sql(
    supabase,
    "update mood_checks set side = null, emotion = null, note = null, source = null, review = null, is_private = null, updated_at = now(), deleted_at = now()",
  );
  await comeBack(page);
  await expect.poll(() => sql(supabase, "select 1 from proofs where deleted_at is null")).toEqual([]);
});

/** Taps one of the five answers and waits for the next statement. */
async function answer(page: Page, i: number, words: string) {
  await expect(sheet(page)).toContainText(STATEMENTS[i].text);
  await page.clock.runFor(400); // a tap sooner than that is the same one
  await tap(page, words);
}

test("twenty statements become five scales, and he can stop and go on on the other device", async ({ page, supabase, otherDevice }) => {
  await nobody(supabase);
  await settings(supabase, { onboarded_at: "2026-12-20T09:00:00Z" }); // the talk comes first
  await open(page);
  const mine = region(page, "How I see myself");
  await expect(mine).toContainText("Twenty statements, one tap each.");
  await mine.getByRole("button", { name: "Answer them" }).click();
  await expect(title(page)).toHaveText("How do you see yourself?");
  for (let i = 0; i < 6; i++) await answer(page, i, STATEMENTS[i].trait === "calm" ? "In between" : STATEMENTS[i].counts === 1 ? "Exactly me" : "Not me at all");
  // Back to the last one, to change it.
  await tap(page, "Back");
  await expect(sheet(page)).toContainText("6 of 20");
  await expect(sheet(page).getByRole("button", { name: "Not me at all" })).toHaveAttribute("aria-pressed", "true");
  await answer(page, 5, "Rather not me");
  await expect(sheet(page)).toContainText("7 of 20");
  await tap(page, "Later");
  await expect(sheet(page)).toHaveCount(0);
  await expect.poll(() => sql(supabase, "select answers from traits")).toEqual([{ answers: [5, 5, 5, 3, 5, 2, ...Array(14).fill(null)] }]);

  const other = await otherDevice();
  await open(other, "/growth", "14:30");
  await region(other, "How I see myself").getByRole("button", { name: "Answer them" }).click();
  await expect(sheet(other)).toContainText("7 of 20");
  for (let i = 6; i < 20; i++) await answer(other, i, STATEMENTS[i].trait === "calm" ? "In between" : STATEMENTS[i].counts === 1 ? "Exactly me" : "Not me at all");
  await expect(sheet(other)).toHaveCount(0);
  await expect(region(other, "How I see myself")).toContainText("OutgoingEasy with people, also new ones");
  await expect(region(other, "How I see myself")).toContainText("CalmA bit of both");
  await expect(region(other, "How I see myself").getByRole("button")).toHaveCount(0); // again after 30 days
  expect(await fits(other)).toBe(true);
});

test("after a month he can answer again, and sees what moved", async ({ page, supabase }) => {
  const all = (calm: number) => STATEMENTS.map((s) => (s.trait === "calm" ? (s.counts === 1 ? calm : 6 - calm) : 3));
  for (const [day, calm] of [["2026-10-20", 2], ["2026-11-22", 4]] as const)
    await sql(supabase, "insert into traits (id, local_date, created_at, answers) values (gen_random_uuid(), $1, $2, $3)", [day, `${day}T05:00:00Z`, JSON.stringify(all(calm))]);
  await open(page);
  const mine = region(page, "How I see myself");
  await expect(mine).toContainText("CalmStays relaxed, more than before");
  await expect(mine).toContainText("WarmA bit of both, as before");
  await expect(mine).toContainText("Your own answers of Tuesday 20 October and Sunday 22 November");
  await expect(mine.getByRole("button", { name: "Answer them again" })).toBeVisible();
});

test("on a day with a private entry there are levels, and nothing is asked", async ({ page, supabase }) => {
  await abilities(supabase, { calm: [2, "2026-12-14"] });
  await sql(
    supabase,
    "insert into mood_checks (id, local_date, created_at, updated_at, note, is_private) values (gen_random_uuid(), $1, $2, $2, 'Dark', true)",
    [TODAY, at("09:00").toISOString()],
  );
  await open(page);
  await expect(one(page, "Staying calm")).toContainText("Level 2");
  await expect(page.getByRole("button", { name: "Answer them" })).toHaveCount(0);
});
