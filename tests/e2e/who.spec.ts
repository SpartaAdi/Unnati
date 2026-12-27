import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { ANSWERS } from "../unit/coach/ask-samples";
import { comeBack, entries, onDevice, plus, say, sheet, tap, title } from "./box";
import { type Body, gemini, nobody, region, settings, type Supabase } from "./coach";
import { expect, FAILED_REQUEST, started, test } from "./test";

const at = (time: string, day = "2026-12-29") => new Date(`${day}T${time}:00+05:30`);
const CUT = "Vikram cut me off in the review";
const who = (page: Page) => region(page, "Who answers");
const pickWho = (page: Page, name: string) => who(page).getByRole("radio", { name }).click({ force: true });
const note = (page: Page) => page.getByRole("region", { name: /Claude/ });
const sql = (supabase: Supabase, text: string, params: unknown[] = []) => supabase.db.as(ANNA).query(text, params);
/** What Claude cost on that day, as the server counts it. */
const cost = (supabase: Supabase, day: string, dollars: number) =>
  sql(supabase, "select add_ai_use($1, 'claude', $2)", [day, Math.round(dollars * 1_000_000)]);
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

async function open(page: Page, tab = "today", now = at("14:20")) {
  await page.clock.install({ time: now });
  await page.goto(`/${tab}`);
  await started(page);
  await page.waitForLoadState("networkidle");
}

test("Claude is asked first, with his words as he wrote them", async ({ page, context }) => {
  const asked = await gemini(context);
  await open(page);
  await say(page, `${CUT}, about 800 euros, and my knee hurt all day`);
  await expect(title(page)).toHaveText("Frustrated");
  expect(asked).toHaveLength(1);
  expect(asked[0]).toMatchObject({ ai: "claude", kind: "tough", text: `${CUT}, about 800 euros, and my knee hurt all day` });
  await tap(page, "Later");
  await page.goto("/me");
  await expect(who(page).getByRole("radio", { name: "Claude" })).toBeChecked();
  await expect(who(page)).toContainText("Last answer:");
  await expect(who(page)).toContainText("Nothing of $100 used yet. New credit on 21 January.");
  expect(await fits(page)).toBe(true);
});

test("until Claude is connected, Gemini answers the same entry", async ({ page, context }) => {
  const asked = await gemini(context, (body) => (body.ai === "claude" ? { status: 204 } : {}));
  await open(page);
  await say(page, CUT);
  await expect(title(page)).toHaveText("Frustrated");
  expect(asked.map((a) => a.ai)).toEqual(["claude", "gemini"]);
  await tap(page, "Later");
  await page.goto("/me");
  await expect(who(page).getByRole("radio", { name: "Claude" })).toBeChecked();
  await expect(who(page)).toContainText("Claude is not connected yet. Gemini answers.");
  // It says who really read it.
  await who(page).getByRole("button", { name: "Bring Gemini up to speed" }).click();
  await expect(sheet(page)).toContainText("What Gemini understood");
});

test("while Nobody answers he can still keep one entry here, and the others are read later", async ({ page, context }) => {
  const asked = await gemini(context);
  await open(page, "me");
  await pickWho(page, "Nobody");
  await expect(who(page)).toContainText("Claude or Gemini reads what you wrote meanwhile once you pick one, except what you keep here.");
  await page.goto("/today");
  await plus(page).click();
  await sheet(page).getByLabel("Keep this one here").check();
  await sheet(page).getByRole("textbox").fill("Neha was rude about my slides");
  await tap(page, "Tough");
  await tap(page, "Later");
  await plus(page).click();
  // Only for the one he said it for.
  await expect(sheet(page).getByLabel("Keep this one here")).not.toBeChecked();
  await sheet(page).getByRole("textbox").fill(CUT);
  await tap(page, "Tough");
  await tap(page, "Later");
  await page.getByRole("button", { name: /Neha was rude/ }).last().click();
  await expect(sheet(page).getByLabel("Keep this one here")).toBeChecked();
  await tap(page, "Close");
  expect(asked).toEqual([]);
  await page.goto("/me");
  await pickWho(page, "Claude");
  await who(page).getByRole("button", { name: "Bring Claude up to speed" }).click();
  await expect(sheet(page)).toContainText("What Claude understood");
  expect(asked.map((a) => (a as unknown as { lines: { text: string }[] }).lines.map((l) => l.text))).toEqual([[CUT]]);
});

test("Nobody sends nothing, on both devices, until he chooses again", async ({ page, context, supabase, otherDevice }) => {
  const asked = await gemini(context);
  await open(page, "me");
  await pickWho(page, "Nobody");
  await expect(who(page)).toContainText("Nothing is read for now.");
  await expect(who(page).getByRole("button", { name: /up to speed|example/ })).toHaveCount(0);
  await expect.poll(() => sql(supabase, "select gemini_since s from app_settings")).toEqual([{ s: null }]);
  const mac = await otherDevice();
  const askedByMac = await gemini(mac.context());
  await open(mac);
  await say(mac, CUT);
  await expect(title(mac)).toHaveText("You weren't heard.");
  await tap(mac, "Later");
  expect(askedByMac).toEqual([]);
  await pickWho(page, "Gemini");
  await expect(who(page).getByRole("button", { name: "Bring Gemini up to speed" })).toBeVisible();
  await page.goto("/today");
  await say(page, "Neha was rude about my slides");
  await expect(title(page)).toHaveText("Frustrated");
  expect(asked.map((a) => a.ai)).toEqual(["gemini"]);
});

test.describe("when the credit is used up", () => {
  test.use({ expectedErrors: [FAILED_REQUEST] });
  const usedUp = (body: Body) => (body.ai === "claude" ? { status: 402, json: { error: "No credit left" } } : {});

  test("Gemini answers the same entry, and Today says so until he closes it", async ({ page, context, supabase, otherDevice }) => {
    await cost(supabase, "2026-12-28", 40);
    const asked = await gemini(context, usedUp);
    await open(page);
    await say(page, CUT);
    await expect(title(page)).toHaveText("Frustrated");
    expect(asked.map((a) => a.ai)).toEqual(["claude", "gemini"]);
    await tap(page, "Later");
    await expect(note(page)).toContainText("Claude's credit is used up");
    await expect(note(page)).toContainText("Gemini answers until the new credit on 21 January.");
    expect(await fits(page)).toBe(true);
    // The next one goes straight to Gemini.
    await say(page, "Neha was rude about my slides");
    await expect(title(page)).toHaveText("Frustrated");
    expect(asked.map((a) => a.ai)).toEqual(["claude", "gemini", "gemini"]);
    await tap(page, "Later");
    // Claude said that it is used up, so the counter is full, whatever was counted.
    await page.goto("/me");
    await expect(who(page)).toContainText("About $100 of $100 used.");
    await expect(who(page)).toContainText("Until 21 January, then Claude again.");
    await expect(who(page).getByRole("radio", { name: "Gemini" })).toBeChecked();

    await page.goto("/today");
    await note(page).getByRole("button", { name: "Close this note" }).click();
    await expect(note(page)).toHaveCount(0);
    await expect.poll(() => sql(supabase, "select closed from app_settings")).toEqual([{ closed: ["empty:2026-12-21"] }]);
    const mac = await otherDevice();
    await open(mac);
    await expect(mac.getByRole("list", { name: "Today so far" })).toBeVisible();
    await expect(note(mac)).toHaveCount(0);

    // The new credit is there, and Claude is asked again.
    await page.clock.setSystemTime(at("14:20", "2027-01-22"));
    await page.reload();
    await expect(note(page)).toContainText("Claude is back");
    await expect(note(page)).toContainText("There is new credit since 21 January.");
    await note(page).getByRole("button", { name: "Close this note" }).click();
    await expect(note(page)).toHaveCount(0);
    await expect.poll(() => sql(supabase, "select ai from app_settings")).toEqual([{ ai: { who: "claude", instead: null } }]);
  });

  test("on the first days of a new credit, Claude is asked again the next day", async ({ page, context }) => {
    await gemini(context, usedUp);
    await open(page, "today", at("14:20", "2026-12-21"));
    await say(page, CUT);
    await tap(page, "Later");
    await expect(note(page)).toContainText("Gemini answers today. Tomorrow Claude is asked again.");
  });
});

test("90% says what he can do, closed it stays closed, and 95% speaks up again", async ({ page, context, supabase }) => {
  await gemini(context);
  await cost(supabase, "2026-12-28", 91);
  await open(page);
  await expect(note(page)).toContainText("91% of Claude's credit is used");
  await expect(note(page)).toContainText("About $91 of $100 used. New credit on 21 January.");
  await expect(note(page).getByRole("button", { name: "Bring Gemini up to speed" })).toBeVisible();
  expect(await fits(page)).toBe(true);
  // All of it is there without scrolling, above the bar.
  const card = (await note(page).boundingBox())!;
  const dock = await page.getByTestId("dock").boundingBox();
  expect(card.y + card.height).toBeLessThanOrEqual(dock?.y ?? page.viewportSize()!.height);
  await page.reload();
  await expect(note(page)).toContainText("91%");
  await note(page).getByRole("button", { name: "Close this note" }).click();
  await expect(note(page)).toHaveCount(0);
  await expect.poll(() => sql(supabase, "select closed from app_settings")).toEqual([{ closed: ["90:2026-12-21"] }]);
  await page.reload();
  await started(page);
  await expect(note(page)).toHaveCount(0);
  await cost(supabase, "2026-12-29", 5);
  await comeBack(page);
  await expect(note(page)).toContainText("96% of Claude's credit is used");
  // Pause: nobody answers, and then Claude again.
  await note(page).getByRole("button", { name: "Pause till then" }).click();
  await expect(note(page)).toHaveCount(0);
  await page.goto("/me");
  await expect(who(page).getByRole("radio", { name: "Nobody" })).toBeChecked();
  await expect(who(page)).toContainText("Until 21 January, then Claude again.");
});

test("from Sunday on, Today says what Claude cost this week, until he closes it", async ({ page, context, supabase }) => {
  await gemini(context);
  await cost(supabase, "2026-12-23", 3);
  await cost(supabase, "2026-12-27", 4);
  await open(page);
  await expect(note(page)).toContainText("Claude this week");
  await expect(note(page)).toContainText("About $7 this week, $7 of $100 since 21 December.");
  await expect(note(page)).toContainText(/At this pace it (lasts until|is used up around)/);
  await note(page).getByRole("button", { name: "Close this note" }).click();
  await expect(note(page)).toHaveCount(0);
  await expect.poll(() => sql(supabase, "select closed from app_settings")).toEqual([{ closed: ["week:2026-12-27"] }]);
});

test("the counter adds up, and he can set it right", async ({ page, supabase }) => {
  await cost(supabase, "2026-12-22", 10);
  await cost(supabase, "2026-12-28", 2);
  await open(page, "me");
  await expect(who(page)).toContainText("About $12 of $100 used. New credit on 21 January.");
  await who(page).getByRole("button", { name: "Set it right" }).click();
  await who(page).getByLabel("Used so far, in $").fill("120");
  await who(page).getByRole("button", { name: "Save" }).click();
  await expect(who(page).getByRole("alert")).toHaveText("Used needs to be between 0 and 100.");
  await who(page).getByLabel("Used so far, in $").fill("30");
  await who(page).getByRole("button", { name: "Save" }).click();
  await expect(who(page)).toContainText("About $30 of $100 used.");
  expect(await fits(page)).toBe(true);
  // From there it goes on adding.
  await cost(supabase, "2026-12-29", 5);
  await comeBack(page);
  await expect(who(page)).toContainText("About $35 of $100 used.");
});

test("the right day of the new credit also moves the day Claude comes back", async ({ page, supabase }) => {
  await settings(supabase, { ai: { who: "claude", instead: { who: "gemini", until: "2027-01-21", why: "chosen" } } });
  await open(page, "me");
  await expect(who(page)).toContainText("Until 21 January, then Claude again.");
  await who(page).getByRole("button", { name: "Set it right" }).click();
  await who(page).getByLabel("Day of the new credit").fill("5");
  await who(page).getByRole("button", { name: "Save" }).click();
  await expect(who(page)).toContainText("Until 5 January, then Claude again.");
});

test("up to speed: it says what it understood, he corrects it, and that goes along from then on", async ({ page, context, supabase }) => {
  const asked = await gemini(context);
  await open(page);
  await say(page, CUT);
  await tap(page, "Later");
  await page.goto("/me");
  await who(page).getByRole("button", { name: "Bring Claude up to speed" }).click();
  await expect(sheet(page)).toContainText("What Claude understood");
  const { understood } = ANSWERS.speed;
  for (const line of understood) await expect(sheet(page)).toContainText(line);
  expect(asked.at(-1)).toMatchObject({ kind: "speed", ai: "claude", lines: [{ text: CUT }] });
  // He has told nothing about himself yet.
  await expect(sheet(page)).not.toContainText("your full text");
  const box = sheet(page).getByLabel("Is something wrong or missing?");
  await box.fill("I teach maths, and my sister lives next door.");
  await tap(page, "Save");
  await expect.poll(() => asked.filter((a) => a.kind === "speed").length).toBe(2);
  await expect(sheet(page)).toContainText("What Claude understood");
  await expect(sheet(page)).toContainText("A short check. Claude always gets your full text.");
  await expect.poll(() => sql(supabase, "select memory from app_settings")).toEqual([{ memory: "I teach maths, and my sister lives next door." }]);
  await tap(page, "That's right");
  await expect(sheet(page)).toBeHidden();
  await page.goto("/today");
  await say(page, "Neha was rude about my slides");
  await expect(title(page)).toHaveText("Frustrated");
  expect(asked.at(-1)).toMatchObject({ kind: "tough", known: { about: "I teach maths, and my sister lives next door." } });
});

test("with nothing to go by, up to speed asks him to tell it, and a deleted text is gone", async ({ page, context, supabase }) => {
  const asked = await gemini(context);
  await open(page, "me");
  await who(page).getByRole("button", { name: "Bring Claude up to speed" }).click();
  await expect(sheet(page)).toContainText("The app knows too little about you yet.");
  expect(asked).toEqual([]);
  await sheet(page).getByLabel("About you").fill("I teach maths.");
  await tap(page, "Save");
  await expect(sheet(page)).toContainText("What Claude understood");
  await sheet(page).getByLabel("Is something wrong or missing?").fill("");
  await tap(page, "Save");
  await expect.poll(() => sql(supabase, "select memory from app_settings")).toEqual([{ memory: null }]);
});

test("what he tells about himself can be 40,000 characters, and all of it goes along", async ({ page, context, supabase }) => {
  const asked = await gemini(context);
  await open(page, "me");
  await who(page).getByRole("button", { name: "Bring Claude up to speed" }).click();
  const box = sheet(page).getByLabel("About you");
  const about = "My sister lives next door. ".repeat(1_500).slice(0, 39_999) + "!";
  await box.fill(`${about}!`);
  await expect(sheet(page)).toContainText("1 characters over");
  await expect(sheet(page).getByRole("button", { name: "Save" })).toBeDisabled();
  await box.fill(about);
  await expect(sheet(page)).not.toContainText("characters over");
  await tap(page, "Save");
  await expect(sheet(page)).toContainText("What Claude understood");
  await expect.poll(() => sql(supabase, "select length(memory) as n from app_settings")).toEqual([{ n: 40_000 }]);
  expect(asked.at(-1)).toMatchObject({ kind: "speed", known: { about } });
});

test("unsafe words about himself open help, and are saved only as a private entry", async ({ page, context, supabase }) => {
  const asked = await gemini(context);
  await open(page, "me");
  await who(page).getByRole("button", { name: "Bring Claude up to speed" }).click();
  await sheet(page).getByLabel("About you").fill("I want to end my life");
  await tap(page, "Save");
  await expect(title(page)).toHaveText("You don't have to handle this alone.");
  await expect.poll(() => sql(supabase, "select note from mood_checks where is_private")).toEqual([{ note: "I want to end my life" }]);
  expect(await sql(supabase, "select 1 from app_settings where memory is not null")).toEqual([]);
  expect(asked).toEqual([]);
});

test("his Nobody from the other device stops a request that is about to go", async ({ page, context, supabase }) => {
  const asked = await gemini(context);
  await open(page);
  await nobody(supabase);
  await say(page, CUT);
  await expect(title(page)).toHaveText("You weren't heard.");
  await tap(page, "Later");
  await expect(entries(page)).toHaveCount(1);
  expect(asked).toEqual([]);
});

test("a private entry today: nothing about Claude on Today", async ({ page, supabase }) => {
  await cost(supabase, "2026-12-28", 91);
  await settings(supabase, { closed: [] });
  await open(page);
  await expect(note(page)).toHaveCount(1);
  await say(page, "I want to end my life");
  await tap(page, "Done");
  await expect.poll(() => onDevice(page, "mood_checks")).toBe(1);
  await expect(note(page)).toHaveCount(0);
});
