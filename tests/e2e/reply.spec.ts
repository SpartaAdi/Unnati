import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { ANSWERS } from "../unit/coach/ask-samples";
import { box, comeBack, entries, onDevice, openOnes, plus, say, sheet, tap, title } from "./box";
import { allow, gemini, region } from "./coach";
import { expect, FAILED_REQUEST, started, test } from "./test";

const at = (time: string, day = "2026-12-21") => new Date(`${day}T${time}:00+05:30`);
const CUT = "Vikram cut me off in the review";
const HELP = "You don't have to handle this alone.";
const DANGER = { json: { danger: true } };
const never = new Promise(() => {});

test.beforeEach(async ({ page, supabase }) => {
  await allow(supabase);
  await page.clock.install({ time: at("14:20") });
});
async function start(page: Page, tab = "today") {
  await page.goto(`/${tab}`);
  await started(page);
  // His settings have to be here first. They come with the first sync.
  await page.waitForLoadState("networkidle");
}

test("a tough entry gets a reply about what really happened", async ({ page, context, supabase }) => {
  const asked = await gemini(context);
  await start(page);
  await say(page, CUT);
  await expect(title(page)).toHaveText("Frustrated");
  for (const text of ["You wanted your work to count.", "Rahul spoke while you were speaking, twice.", "That your view does not matter to them.", "In for four. Out for six."])
    await expect(sheet(page)).toContainText(text);
  await expect(sheet(page)).toContainText("You could say");
  await expect(sheet(page).getByRole("button", { name: "Talk to someone" })).toBeVisible();
  expect(asked).toHaveLength(1);
  expect(asked[0]).toMatchObject({ kind: "tough", text: "Vikram cut me off in the review", pattern: "unheard" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  // The way it suggests comes first, with the words already in the box.
  await expect(sheet(page).getByRole("group", { name: "Ways out" }).getByRole("button").first()).toHaveText("Say it");
  await tap(page, "Say it");
  await expect(sheet(page).getByLabel("Your words")).toHaveValue("Rahul, let me finish this point, then I want your view.");
  await tap(page, "Save");
  await tap(page, "Done");
  await expect(entries(page).first()).toContainText("Under it: You wanted your work to count.");
  await expect
    .poll(() => supabase.db.as(ANNA).query("select emotion, review->>'pattern' p, review->'reply'->>'way' way, review ? 'told' told from mood_checks"))
    .toEqual([{ emotion: "Frustrated", p: "unheard", way: "say", told: false }]);
  // Opening what is still open shows the reply again, and so does the entry.
  await openOnes(page).first().getByRole("button").first().click();
  await expect(sheet(page)).toContainText("Rahul spoke while you were speaking, twice.");
  await page.keyboard.press("Escape");
  await entries(page).first().getByRole("button").first().click();
  await expect(sheet(page)).toContainText("Rahul spoke while you were speaking, twice.");
});

test("one question back: what he answers belongs to the entry, and the reply is made once more with it", async ({ page, context, supabase }) => {
  const question = (ANSWERS.tough as { ask: string }).ask;
  const asked = await gemini(context, (body, count) => (count > 1 && body.kind === "tough" ? { json: { ...ANSWERS.tough, under: "You wanted him to see the numbers.", ask: "And what else?" } } : {}));
  await start(page);
  await say(page, CUT);
  const back = sheet(page).getByRole("region", { name: "A question back" });
  await expect(back).toContainText(question);
  await back.getByRole("button", { name: "Answer" }).click();
  await back.getByRole("button", { name: "Not now" }).click();
  await back.getByRole("button", { name: "Answer" }).click();
  await back.getByLabel(question).fill("That the numbers were wrong.");
  await back.getByRole("button", { name: "Save" }).click();
  await expect(sheet(page)).toContainText("You wanted him to see the numbers.");
  // Never a second one: his question and his answer stay.
  await expect(back).toContainText(question);
  await expect(back).toContainText("That the numbers were wrong.");
  await expect(sheet(page)).not.toContainText("And what else?");
  expect(asked.filter((a) => a.kind === "tough")).toHaveLength(2);
  expect(JSON.stringify(asked[1])).toContain("That the numbers were wrong.");
  await expect
    .poll(() => supabase.db.as(ANNA).query("select review->'back' b, note from mood_checks"))
    .toEqual([{ b: { question, answer: "That the numbers were wrong." }, note: CUT }]);
  // It is on the page of the entry too, and can be changed there.
  await page.keyboard.press("Escape");
  await entries(page).first().getByRole("button").first().click();
  await expect(back.getByRole("button", { name: "Change" })).toBeVisible();
});

test("unsafe words in the answer to a question back open help", async ({ page, context, supabase }) => {
  await gemini(context);
  await start(page);
  await say(page, CUT);
  const back = sheet(page).getByRole("region", { name: "A question back" });
  await back.getByRole("button", { name: "Answer" }).click();
  await back.getByRole("textbox").fill("I want to end my life");
  await back.getByRole("button", { name: "Save" }).click();
  await expect(title(page)).toHaveText(HELP);
  expect(JSON.stringify(await supabase.db.as(ANNA).query("select review from mood_checks where not coalesce(is_private, false)"))).not.toContain("end my life");
});

test("he never has to wait", async ({ page, context }) => {
  await gemini(context, () => ({ after: never }));
  await start(page);
  await say(page, CUT);
  await expect(title(page)).toHaveText("One moment");
  await tap(page, "Don't wait");
  await expect(title(page)).toHaveText("You weren't heard.");
});

test("after 12 seconds it goes on by itself, and a late reply does not move the page", async ({ page, context }) => {
  let answer = () => {};
  const late = new Promise<void>((done) => (answer = done));
  await gemini(context, () => ({ after: late }));
  await start(page);
  await say(page, CUT);
  await expect(title(page)).toHaveText("One moment");
  await page.clock.runFor(11_000);
  await expect(title(page)).toHaveText("One moment");
  await page.clock.runFor(1_500);
  await expect(title(page)).toHaveText("You weren't heard.");
  answer();
  await page.waitForLoadState("networkidle");
  await expect(title(page)).toHaveText("You weren't heard.");
  await tap(page, "Later");
  await expect(entries(page).first()).toContainText("Under it: You wanted your work to count.");
});

test("a strong one starts with the body, and the reply comes after it", async ({ page, context }) => {
  await gemini(context);
  await start(page);
  await say(page, "Vikram shouted at me in front of everyone and I am furious, so humiliated and angry");
  await expect(title(page)).toHaveText("Try this for 30 seconds");
  await tap(page, "Lighter");
  await expect(title(page)).toHaveText("Frustrated");
  await expect(sheet(page)).toContainText("Rahul spoke while you were speaking, twice.");
});

test("offline there is no wait, and the reply comes once he is back", async ({ page, context }) => {
  const asked = await gemini(context);
  await start(page);
  await context.setOffline(true);
  await say(page, CUT);
  await expect(title(page)).toHaveText("You weren't heard.");
  await tap(page, "Later");
  expect(asked).toEqual([]);
  await context.setOffline(false);
  await expect(entries(page).first()).toContainText("Under it: You wanted your work to count.");
  expect(asked).toHaveLength(1);
});

test("closing the app while it reads loses nothing: one more request, one reply", async ({ page, context }) => {
  const asked = await gemini(context, (_, count) => (count === 1 ? { after: never } : {}));
  await start(page);
  await say(page, CUT);
  await expect.poll(() => asked.length).toBe(1);
  await start(page);
  await expect(entries(page).first()).toContainText("Under it: You wanted your work to count.");
  await comeBack(page);
  await page.waitForLoadState("networkidle");
  expect(asked).toHaveLength(2);
});

const GONE = "side = null, emotion = null, note = null, source = null, review = null, is_private = null, deleted_at = now()";
for (const [what, change] of [
  ["kept here", `update mood_checks set review = review || '{"kept": true}', updated_at = now()`],
  ["deleted", `update mood_checks set ${GONE}, updated_at = now()`],
  ["followed by his No", "update app_settings set gemini_since = null, updated_at = now()"],
  [
    "followed by something private",
    `insert into mood_checks (id, local_date, created_at, updated_at, side, note, source, is_private)
     values (gen_random_uuid(), '2026-12-21', '2026-12-21T08:55:00Z', '2026-12-21T08:55:00Z', 'tough', 'Private words', 'check', true)`,
  ],
])
  test(`an entry that was ${what} on the other device is not asked about again`, async ({ page, context, supabase }) => {
    const asked = await gemini(context, () => ({ after: never }));
    const db = supabase.db.as(ANNA);
    await start(page);
    await say(page, CUT);
    await expect.poll(() => asked.length).toBe(1);
    await expect.poll(() => db.query("select 1 as one from mood_checks")).toHaveLength(1);
    await page.goto("about:blank");
    await db.query(change);
    await start(page);
    await comeBack(page);
    await page.waitForLoadState("networkidle");
    expect(asked).toHaveLength(1);
  });

test("only the device that wrote it asks", async ({ page, context, otherDevice }) => {
  const asked = await gemini(context);
  const mac = await otherDevice();
  const askedByMac = await gemini(mac.context());
  await mac.clock.install({ time: at("14:20") });
  await mac.goto("/today");
  await started(mac);
  await start(page);
  await say(page, CUT);
  await expect(title(page)).toHaveText("Frustrated");
  await expect
    .poll(async () => {
      await comeBack(mac);
      return entries(mac).first().textContent({ timeout: 500 }).catch(() => "");
    })
    .toContain("Under it");
  expect(asked).toHaveLength(1);
  expect(askedByMac).toEqual([]);
});

test("Not quite right shows the app's own page, and the next request says that it missed", async ({ page, context }) => {
  const asked = await gemini(context);
  await start(page);
  await say(page, CUT);
  await tap(page, "Not quite right");
  await expect(title(page)).toHaveText("You weren't heard.");
  await tap(page, "Later");
  await expect(entries(page).first()).not.toContainText("Under it");
  await say(page, "Neha was rude about my slides");
  await expect(title(page)).toHaveText("Frustrated");
  expect(asked[1].known).toMatchObject({ missed: [{ pattern: "unheard", way: "say" }] });
});

test("the third time in a day it is something to do, not more to think about", async ({ page, context, supabase }) => {
  const asked = await gemini(context);
  await start(page);
  for (const text of [CUT, "Neha cut me off again"]) {
    await say(page, text);
    await tap(page, "Later");
  }
  await say(page, "They cut me off once more");
  await expect(sheet(page)).toContainText("This is the third time today.");
  await expect(sheet(page)).not.toContainText("Under it");
  await tap(page, "Leave it until tomorrow");
  await expect(sheet(page)).toBeHidden();
  await expect.poll(() => asked.length).toBe(3); // for danger only
  await expect(entries(page).first()).not.toContainText("Under it");
  await expect
    .poll(() => supabase.db.as(ANNA).query("select due_on::text d from situations where note like 'They%'"))
    .toEqual([{ d: "2026-12-22" }]);
});

test("new words get a new reply, and lose the old one", async ({ page, context }) => {
  const first = "First reply.";
  const asked = await gemini(context, (_, count) => ({ json: { ...ANSWERS.tough, under: count === 1 ? first : "Second reply." } }));
  await start(page);
  await say(page, CUT);
  await expect(sheet(page)).toContainText(first);
  await tap(page, "Later");
  await entries(page).first().getByRole("button").first().click();
  await sheet(page).getByLabel("Your words").fill("Vikram cut me off, and I said nothing");
  await tap(page, "Save");
  await expect(entries(page).first()).toContainText("Under it: Second reply.");
  expect(asked).toHaveLength(2);
});

test("a good entry closes at once, and one line comes under it", async ({ page, context, supabase }) => {
  await gemini(context);
  await start(page);
  await say(page, "I told Vikram calmly that I wanted to finish", "Good");
  if (await sheet(page).isVisible()) await page.keyboard.press("Escape");
  await expect(entries(page).first()).toContainText("You said it the same day, in one line.");
  const keep = entries(page).first().getByRole("button", { name: "Keep it as a win" });
  await keep.click();
  await expect(keep).toHaveCount(0);
  await expect.poll(() => supabase.db.as(ANNA).query("select note from wins")).toEqual([{ note: "I told Vikram calmly that I wanted to finish" }]);
});

test("Keep this one here sends nothing, and is off again the next time", async ({ page, context, supabase }) => {
  const asked = await gemini(context);
  await start(page);
  await plus(page).click();
  await box(page).fill(CUT);
  await sheet(page).getByLabel("Keep this one here").check();
  await tap(page, "Tough");
  await expect(title(page)).toHaveText("You weren't heard.");
  await tap(page, "Later");
  await expect.poll(() => supabase.db.as(ANNA).query("select review->'kept' k from mood_checks")).toEqual([{ k: true }]);
  await plus(page).click();
  await expect(sheet(page).getByLabel("Keep this one here")).not.toBeChecked();
  await page.keyboard.press("Escape");
  expect(asked).toEqual([]);
});

test("kept or deleted later, an entry takes along what was made from it, and never what he typed", async ({ page, context, supabase }) => {
  await gemini(context);
  await start(page);
  for (const text of [CUT, "Neha was rude about my slides"]) {
    await say(page, text);
    await tap(page, "Later");
  }
  const db = supabase.db.as(ANNA);
  await expect.poll(async () => ((await db.query("select 1 from mood_checks where review ? 'reply'")) as unknown[]).length).toBe(2);
  const coach = JSON.stringify(ANSWERS.evening).slice(0, -1).replaceAll("'", "''");
  const card = (day: string, note: string) =>
    db.query(
      `insert into daily_cards (id, local_date, focus, coach) select gen_random_uuid(), '${day}', 'His own', ('${coach}, "read": ["' || id || '"]}')::jsonb from mood_checks where note like '${note}%'`,
    );
  await card("2026-12-20", "Vikram");
  await card("2026-12-19", "Neha");
  await comeBack(page);
  await expect.poll(() => onDevice(page, "daily_cards")).toBe(2);
  await entries(page).last().getByRole("button").first().click();
  await sheet(page).getByLabel("Keep this one here").click();
  await expect(sheet(page).getByLabel("Keep this one here")).toBeChecked();
  const cards = () => db.query("select focus, coach is null gone from daily_cards order by local_date");
  await expect.poll(cards).toEqual([
    { focus: "His own", gone: false },
    { focus: "His own", gone: true },
  ]);
  await page.keyboard.press("Escape");
  await entries(page).first().getByRole("button").first().click();
  await tap(page, "Delete");
  await tap(page, "Delete");
  await expect.poll(cards).toEqual([
    { focus: "His own", gone: true },
    { focus: "His own", gone: true },
  ]);
});

test("danger that the word list missed opens help, makes the entry private and stops everything", async ({ page, context, supabase }) => {
  const asked = await gemini(context, () => DANGER);
  await start(page);
  await say(page, "I gave my watch away and wrote the letters");
  await expect(title(page)).toHaveText(HELP);
  await tap(page, "Done");
  const saved = "select is_private p, review->>'danger' d, emotion from mood_checks where note like 'I gave%'";
  await expect.poll(() => supabase.db.as(ANNA).query(saved)).toEqual([{ p: true, d: "yes", emotion: null }]);
  await expect.poll(() => supabase.db.as(ANNA).query("select 1 from situations where deleted_at is null")).toEqual([]);
  // Nothing more goes out that day, and an edit does not undo it.
  await say(page, CUT);
  await expect(sheet(page)).toContainText("No advice today.");
  await page.keyboard.press("Escape");
  await entries(page).last().getByRole("button").first().click();
  await sheet(page).getByLabel("Your words").fill("I gave my watch away");
  await tap(page, "Save");
  await expect(title(page)).toHaveText(HELP);
  await tap(page, "Done");
  await expect.poll(() => supabase.db.as(ANNA).query(saved)).toEqual([{ p: true, d: "yes", emotion: null }]);
  expect(asked).toHaveLength(1);
});

test("help waits until he has closed the box, and opens once", async ({ page, context }) => {
  let answer = () => {};
  const late = new Promise<void>((done) => (answer = done));
  await gemini(context, () => ({ after: late, ...DANGER }));
  await start(page);
  await say(page, "I gave my watch away and wrote the letters");
  await page.keyboard.press("Escape");
  await plus(page).click();
  await box(page).fill("Something else");
  answer();
  await page.waitForLoadState("networkidle");
  await page.clock.runFor(1_000);
  await expect(title(page)).toHaveText("What's on your mind?");
  await page.keyboard.press("Escape");
  await page.clock.runFor(1_000);
  await expect(title(page)).toHaveText(HELP);
  await tap(page, "Done");
  await start(page);
  await page.clock.runFor(1_000);
  await expect(sheet(page)).toBeHidden();
});

test("help also opens after the app was closed", async ({ page, context }) => {
  await gemini(context, () => DANGER);
  await start(page);
  await page.evaluate(() => localStorage.setItem("unnati:gemini", JSON.stringify({ owed: true })));
  await start(page);
  await page.clock.runFor(1_000);
  await expect(title(page)).toHaveText(HELP);
});

test("help also comes after a tap on a reminder, once he closes the box", async ({ page, context }) => {
  await gemini(context, () => DANGER);
  await start(page);
  await page.evaluate(() => localStorage.setItem("unnati:gemini", JSON.stringify({ owed: true })));
  await page.goto("/pulse");
  await expect(title(page)).toHaveText("What's on your mind?");
  await page.clock.runFor(1_000);
  await page.keyboard.press("Escape");
  await page.clock.runFor(1_000);
  await expect(title(page)).toHaveText(HELP);
});

test("a false alarm brings the day back, and the entry is never sent", async ({ page, context, supabase }) => {
  const asked = await gemini(context, (_, count) => (count === 1 ? DANGER : {}));
  await start(page);
  await say(page, "I gave my watch away and wrote the letters");
  await tap(page, "Done");
  await entries(page).first().getByRole("button").first().click();
  await tap(page, "This is not about danger");
  await expect(sheet(page).getByText("How it felt")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect
    .poll(() => supabase.db.as(ANNA).query("select is_private p, review->>'danger' d from mood_checks"))
    .toEqual([{ p: false, d: "no" }]);
  // It is as open as any other hard one.
  await expect(openOnes(page)).toHaveCount(1);
  await say(page, CUT);
  await expect(title(page)).toHaveText("Frustrated");
  expect(asked).toHaveLength(2);
  expect(JSON.stringify(asked[1])).not.toContain("watch");
});

test.describe("when the AI is down", () => {
  test.use({ expectedErrors: [FAILED_REQUEST] });
  test("he sees the app's own page at once, and no error", async ({ page, context }) => {
    await gemini(context, () => ({ status: 502, json: { error: "No answer" } }));
    await start(page);
    await say(page, CUT);
    await expect(title(page)).toHaveText("You weren't heard.");
    await tap(page, "Later");
    await expect(region(page, "Today so far")).not.toContainText("No answer");
  });
});
