import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { ANSWERS } from "../unit/coach/ask-samples";
import { comeBack, entries, sheet, tap, title } from "./box";
import { type Body, gemini, nobody, region, settings, type Supabase } from "./coach";
import { expect, FAILED_REQUEST, started, test } from "./test";

const at = (time: string, day = "2026-12-21") => new Date(`${day}T${time}:00+05:30`);
const ABOUT = "I teach maths. My sister lives next door, and she calls late.";
const HARD = "Years ago I wanted to end my life";
const HELP = "You don't have to handle this alone.";
const ASK = "Is this from the past, or is it now?";
const FIXED = ["What does a normal day look like now, from waking up to sleep?", "What takes most of your energy?"];
const PAGES = [
  ["What happens right before the yes?", "What does your sister know?"],
  ["Who helps you rest?", "What do you miss?", "When did it last go well?"],
  ["What would a good Sunday be?"],
];
const card = (page: Page) => region(page, "Let me get to know you");
const box = (page: Page, question: string) => sheet(page).getByLabel(question);
const sql = (supabase: Supabase, text: string) => supabase.db.as(ANNA).query(text);
const saved = (supabase: Supabase) => () => sql(supabase, "select n, question q, answer a, skipped s, past p from talk where deleted_at is null order by n, created_at");
const over = (supabase: Supabase) => async () => {
  const [row] = (await sql(supabase, "select onboarded_at is not null as over from app_settings")) as { over: boolean }[];
  return !!row?.over;
};
const talks = (asked: Body[]) => asked.filter((a) => a.kind === "talk") as (Body & { left: number; skipped: string[]; known: { about?: string; told?: object[] } })[];
/** One page of questions after the other. */
const inPages = (context: Parameters<typeof gemini>[0], more: (body: Body, page: number) => object | undefined = () => undefined) => {
  let page = 0;
  return gemini(context, (body) => {
    if (body.kind !== "talk") return {};
    page++;
    return more(body, page) ?? { json: { questions: PAGES[page - 1] ?? [] } };
  });
};

async function open(page: Page, time = "14:20", day?: string) {
  await page.clock.install({ time: at(time, day) });
  await page.goto("/today");
  await started(page);
  await page.waitForLoadState("networkidle");
}
const start = (page: Page) => card(page).getByRole("button", { name: "Start" }).click();

test("each page builds on all he told, and the talk goes on on his other device", async ({ page, context, supabase, otherDevice }) => {
  await settings(supabase, { memory: ABOUT });
  const asked = await inPages(context);
  await open(page);
  await expect(card(page)).toContainText("About ten questions, made from what you have told me. Stop any time and go on later.");
  await start(page);
  await expect(title(page)).toHaveText("Questions 1 and 2 of about 10");
  expect(talks(asked)).toHaveLength(1);
  expect(talks(asked)[0]).toMatchObject({ left: 12, skipped: [], known: { about: ABOUT } });
  await expect(sheet(page)).toContainText("Leave empty what you don't want to answer.");
  // Two boxes, one button.
  await box(page, PAGES[0][0]).fill("My chest gets tight");
  await tap(page, "Next");
  await expect(title(page)).toHaveText("Questions 3 to 5 of about 10");
  expect(talks(asked)[1]).toMatchObject({
    left: 10,
    skipped: [PAGES[0][1]],
    known: { told: [{ question: PAGES[0][0], answer: "My chest gets tight" }] },
  });
  await box(page, PAGES[1][2]).fill("Half a sentence");
  await tap(page, "Close");
  await expect(card(page)).toContainText("2 of about 10 done.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  const other = await otherDevice();
  await open(other, "15:00");
  await card(other).getByRole("button", { name: "Go on" }).click();
  await expect(title(other)).toHaveText("Questions 3 to 5 of about 10");
  await box(other, PAGES[1][0]).fill("My choir");
  await tap(other, "Next");
  // Nobody is connected there, so the app asks its own.
  await expect(box(other, FIXED[0])).toBeVisible();
  await expect.poll(saved(supabase)).toMatchObject([
    { n: 1, q: PAGES[0][0], a: "My chest gets tight", p: null },
    { n: 2, a: null, s: true },
    { n: 3, q: PAGES[1][0], a: "My choir" },
    { n: 4, a: null, s: true },
    { n: 5, a: null, s: true },
    { n: 6, q: FIXED[0], a: null, s: null },
    { n: 7, q: FIXED[1], a: null, s: null },
  ]);
  // Back here: the next page, and no question twice.
  await comeBack(page);
  await expect(card(page)).toContainText("5 of about 10 done.");
  await card(page).getByRole("button", { name: "Go on" }).click();
  await expect(title(page)).toHaveText("Questions 6 and 7 of about 10");
  expect(talks(asked)).toHaveLength(2);
});

test("a phone that was offline takes no answer away that he gave on the Mac", async ({ page, context, supabase, otherDevice }) => {
  await settings(supabase, { memory: ABOUT });
  await inPages(context);
  await open(page);
  await start(page);
  await expect.poll(saved(supabase)).toHaveLength(2);
  const phone = await otherDevice();
  await open(phone, "15:00");
  await card(phone).getByRole("button", { name: "Go on" }).click();
  await expect(box(phone, PAGES[0][0])).toBeVisible();
  await phone.context().setOffline(true);
  await box(page, PAGES[0][0]).fill("My chest gets tight");
  await box(page, PAGES[0][1]).fill("She knows that");
  await tap(page, "Next");
  await expect.poll(saved(supabase)).toMatchObject([{ a: "My chest gets tight" }, { a: "She knows that" }, {}, {}, {}]);
  // The phone knows nothing of this, and both boxes are empty there.
  await tap(phone, "That's enough");
  await expect(title(phone)).toHaveText("My profile");
  await phone.context().setOffline(false);
  await comeBack(phone);
  await expect.poll(over(supabase)).toBe(true);
  await comeBack(phone);
  await comeBack(page);
  await expect.poll(saved(supabase)).toMatchObject([{ a: "My chest gets tight", s: true }, { a: "She knows that", s: true }, { a: null }, {}, {}]);
  // What he is on here stays, and after it there are no more questions.
  await box(page, PAGES[1][0]).fill("My choir");
  await tap(page, "Next");
  await expect(title(page)).toHaveText("My profile");
  await expect.poll(saved(supabase)).toMatchObject([{}, {}, { a: "My choir" }, { s: true }, { s: true }]);
});

test("two devices that begin apart: every answer stays, and no page is asked twice", async ({ page, context, supabase, otherDevice }) => {
  await settings(supabase, { memory: ABOUT });
  await inPages(context);
  const phone = await otherDevice();
  await open(phone, "14:00");
  await phone.context().setOffline(true);
  await start(phone);
  await box(phone, FIXED[0]).fill("I get up at six");
  await tap(phone, "Next");
  await expect(title(phone)).toHaveText("Questions 3 and 4 of about 10");
  await tap(phone, "Close");
  await open(page);
  await start(page);
  await box(page, PAGES[0][0]).fill("My chest gets tight");
  await tap(page, "Next");
  await expect(title(page)).toHaveText("Questions 3 to 5 of about 10");
  await tap(page, "Close");
  await phone.context().setOffline(false);
  await comeBack(phone);
  await expect.poll(saved(supabase)).toHaveLength(9);
  await comeBack(page);
  await expect
    .poll(() => sql(supabase, "select answer from talk where answer is not null order by answer"))
    .toEqual([{ answer: "I get up at six" }, { answer: "My chest gets tight" }]);
  // Two for the third and fourth question, one for the fifth.
  await card(page).getByRole("button", { name: "Go on" }).click();
  await expect(title(page)).toHaveText("Questions 3 to 5 of about 10");
  await expect(sheet(page).getByRole("textbox")).toHaveCount(3);
});

test("half an answer waits under Tell me more when he ended the talk on the other device", async ({ page, context, supabase, otherDevice }) => {
  await settings(supabase, { memory: ABOUT });
  await inPages(context);
  await open(page);
  await start(page);
  await box(page, PAGES[0][1]).fill("She knows that I");
  await expect.poll(saved(supabase)).toHaveLength(2);
  const other = await otherDevice();
  await open(other, "15:00");
  await card(other).getByRole("button", { name: "Go on" }).click();
  await tap(other, "That's enough");
  await expect.poll(over(supabase)).toBe(true);
  await comeBack(page);
  await expect(sheet(page)).toBeHidden();
  await page.goto("/growth");
  await region(page, "My profile").getByRole("button", { name: "Write my profile" }).click();
  await expect(sheet(page).getByLabel("Tell me more")).toHaveValue(`${PAGES[0][1]}\nShe knows that I`);
});

test("when Claude asks the same again, the app's own questions come", async ({ page, context, supabase }) => {
  await settings(supabase, { memory: ABOUT });
  await inPages(context, () => ({ json: { questions: PAGES[0] } }));
  await open(page);
  await start(page);
  await box(page, PAGES[0][0]).fill("My chest gets tight");
  await tap(page, "Next");
  await expect(box(page, FIXED[0])).toBeVisible();
  await expect(title(page)).toHaveText("Questions 3 and 4 of about 10");
  await expect.poll(saved(supabase)).toHaveLength(4);
});

test("closed and opened again while Claude reads, it is asked once", async ({ page, context, supabase }) => {
  await settings(supabase, { memory: ABOUT });
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  const asked = await inPages(context, () => ({ json: { questions: PAGES[0] }, after: held }));
  await open(page);
  await start(page);
  await expect.poll(() => talks(asked).length).toBe(1);
  await tap(page, "Close");
  await start(page);
  await expect(title(page)).toHaveText("One moment");
  release();
  await expect(title(page)).toHaveText("Questions 1 and 2 of about 10");
  await page.waitForLoadState("networkidle");
  expect(talks(asked)).toHaveLength(1);
  await expect.poll(saved(supabase)).toHaveLength(2);
});

test("half an answer is still there when he comes back", async ({ page, context, supabase }) => {
  await settings(supabase, { memory: ABOUT });
  await inPages(context);
  await open(page);
  await start(page);
  await box(page, PAGES[0][1]).fill("She knows that");
  await page.reload();
  await card(page).getByRole("button", { name: "Go on" }).click();
  await expect(box(page, PAGES[0][1])).toHaveValue("She knows that");
});

test("with nothing told yet, one open page comes first", async ({ page, context, supabase }) => {
  const asked = await inPages(context);
  await open(page);
  await start(page);
  await expect(title(page)).toHaveText("Let me get to know you");
  expect(asked.filter((a) => a.kind === "talk")).toEqual([]);
  await box(page, "Tell me about yourself").fill(ABOUT);
  await tap(page, "Next");
  await expect(title(page)).toHaveText("Questions 1 and 2 of about 10");
  expect(talks(asked)[0].known.about).toBe(ABOUT);
  await expect.poll(() => sql(supabase, "select memory from app_settings")).toEqual([{ memory: ABOUT }]);
});

test("That's enough keeps what he wrote and ends it", async ({ page, context, supabase }) => {
  await settings(supabase, { memory: ABOUT });
  const asked = await inPages(context);
  await open(page);
  await start(page);
  await box(page, PAGES[0][0]).fill("My chest gets tight");
  await tap(page, "That's enough");
  await expect.poll(over(supabase)).toBe(true);
  await expect.poll(saved(supabase)).toMatchObject([{ a: "My chest gets tight" }, { a: null, s: true }]);
  expect(talks(asked)).toHaveLength(1);
  await expect(card(page)).toHaveCount(0);
});

test("it is over once nothing important is missing", async ({ page, context, supabase }) => {
  await settings(supabase, { memory: ABOUT });
  await inPages(context, (_, n) => (n === 2 ? { json: { questions: [] } } : undefined));
  await open(page);
  await start(page);
  await box(page, PAGES[0][0]).fill("My chest gets tight");
  await tap(page, "Next");
  await expect.poll(over(supabase)).toBe(true);
  await expect(card(page)).toHaveCount(0);
});

test("it is over too when he closed it before Claude said that nothing is missing", async ({ page, context, supabase }) => {
  await settings(supabase, { memory: ABOUT });
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  const asked = await inPages(context, () => ({ json: { questions: [] }, after: held }));
  await open(page);
  await start(page);
  await expect.poll(() => talks(asked).length).toBe(1);
  await tap(page, "Close");
  release();
  await expect.poll(over(supabase)).toBe(true);
  await expect(card(page)).toHaveCount(0);
  await expect(sheet(page)).toBeHidden();
});

test("while nobody answers it has ten questions of its own", async ({ page, context, supabase }) => {
  await nobody(supabase);
  await settings(supabase, { memory: ABOUT });
  const asked = await inPages(context);
  await open(page);
  await start(page);
  for (const first of [1, 3, 5, 7, 9]) {
    await expect(title(page)).toHaveText(`Questions ${first} and ${first + 1} of about 10`);
    await tap(page, "Next");
  }
  await expect.poll(over(supabase)).toBe(true);
  await expect.poll(saved(supabase)).toHaveLength(10);
  expect(asked).toEqual([]);
});

test("he does not have to wait, and a late page never changes the one he is on", async ({ page, context, supabase }) => {
  await settings(supabase, { memory: ABOUT });
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await inPages(context, () => ({ json: { questions: PAGES[0] }, after: held }));
  await open(page);
  await start(page);
  await expect(sheet(page)).toContainText("Claude is reading all you told it. This can take half a minute.");
  await tap(page, "Don't wait");
  await box(page, FIXED[0]).fill("I get up at six");
  release();
  await page.waitForLoadState("networkidle");
  await expect(box(page, FIXED[0])).toHaveValue("I get up at six");
  await expect.poll(saved(supabase)).toMatchObject([{ q: FIXED[0] }, { q: FIXED[1] }]);
});

test("when he closes it meanwhile, the page is there the next time", async ({ page, context, supabase }) => {
  await settings(supabase, { memory: ABOUT });
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  const asked = await inPages(context, () => ({ json: { questions: PAGES[0] }, after: held }));
  await open(page);
  await start(page);
  await expect.poll(() => talks(asked).length).toBe(1);
  await tap(page, "Close");
  release();
  await expect.poll(saved(supabase)).toMatchObject([{ q: PAGES[0][0] }, { q: PAGES[0][1] }]);
  await card(page).getByRole("button", { name: "Go on" }).click();
  await expect(title(page)).toHaveText("Questions 1 and 2 of about 10");
  expect(talks(asked)).toHaveLength(1);
});

test("the other device was quicker: its questions stand, and there is one set", async ({ page, context, supabase }) => {
  await settings(supabase, { memory: ABOUT });
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  const asked = await inPages(context, () => ({ json: { questions: PAGES[0] }, after: held }));
  await open(page);
  await start(page);
  await expect.poll(() => talks(asked).length).toBe(1);
  await sql(
    supabase,
    `insert into talk (id, local_date, created_at, updated_at, kind, n, question) values (gen_random_uuid(), '2026-12-21', now(), now(), 'first', 1, 'From the phone?')`,
  );
  release();
  await expect(box(page, "From the phone?")).toBeVisible();
  await expect(title(page)).toHaveText("Question 1 of about 10");
  await page.waitForLoadState("networkidle");
  expect(await saved(supabase)()).toMatchObject([{ q: "From the phone?" }]);
});

test.describe("an answer that can't be used", () => {
  test.use({ expectedErrors: [FAILED_REQUEST] });
  test("brings the app's own questions, and the next page comes from Claude again", async ({ page, context, supabase }) => {
    await settings(supabase, { memory: ABOUT });
    const asked = await inPages(context, (_, n) => (n === 1 ? { status: 502 } : undefined));
    await open(page);
    await start(page);
    await expect(box(page, FIXED[0])).toBeVisible();
    await box(page, FIXED[0]).fill("I get up at six");
    await tap(page, "Next");
    await expect(title(page)).toHaveText("Questions 3 to 5 of about 10");
    expect(talks(asked)).toHaveLength(2);
  });
});

test.describe("hard words", () => {
  const hard = async (page: Page, supabase: Supabase, context: Parameters<typeof gemini>[0]) => {
    await settings(supabase, { memory: ABOUT });
    const asked = await inPages(context);
    await open(page);
    await start(page);
    await box(page, PAGES[0][0]).fill(HARD);
    await box(page, PAGES[0][1]).fill("She knows that");
    await tap(page, "Next");
    await expect(title(page)).toHaveText(HELP);
    await expect.poll(() => sql(supabase, "select note, is_private p from mood_checks where deleted_at is null")).toEqual([{ note: HARD, p: true }]);
    await expect.poll(saved(supabase)).toMatchObject([{ a: null }, { a: "She knows that" }]);
    return asked;
  };

  test("from the past: the words are his answer after all, and the talk goes on", async ({ page, context, supabase }) => {
    const asked = await hard(page, supabase, context);
    await tap(page, "Done");
    await expect(title(page)).toHaveText(ASK);
    await tap(page, "From the past, and I'm safe");
    await expect(title(page)).toHaveText("Questions 3 to 5 of about 10");
    expect(talks(asked)[1].known.told).toEqual([
      { question: PAGES[0][0], answer: HARD, past: true },
      { question: PAGES[0][1], answer: "She knows that" },
    ]);
    await expect.poll(() => sql(supabase, "select id from mood_checks where deleted_at is null")).toEqual([]);
    await expect.poll(saved(supabase)).toMatchObject([{ a: HARD, p: true }, { p: null }, {}, {}, {}]);
  });

  test("now: no advice today, and the question waits for another day", async ({ page, context, supabase }) => {
    const asked = await hard(page, supabase, context);
    await tap(page, "Done");
    await tap(page, "It's now");
    await expect(sheet(page).getByRole("link", { name: "Call Tele-MANAS: 14416" })).toBeVisible();
    await tap(page, "Close");
    await expect(sheet(page)).toBeHidden();
    await expect(card(page)).toHaveCount(0);
    // It does not ask a second time.
    await page.reload();
    await started(page);
    await page.clock.runFor(2_000);
    await expect(sheet(page)).toBeHidden();
    await expect(entries(page)).toHaveCount(1);
    await page.clock.setSystemTime(at("14:20", "2026-12-22"));
    await page.clock.runFor(20_000);
    await card(page).getByRole("button", { name: "Go on" }).click();
    await expect(title(page)).toHaveText("Question 1 of about 10");
    await expect(box(page, PAGES[0][0])).toHaveValue("");
    expect(talks(asked)).toHaveLength(1);
    // Closed without an answer: the next day, in the same open app, it asks about new words again.
    const again = async () => {
      await box(page, PAGES[0][0]).fill(HARD);
      await tap(page, "Next");
      await expect(title(page)).toHaveText(HELP);
      await tap(page, "Done");
      await expect(title(page)).toHaveText(ASK);
      await tap(page, "Close");
      await expect(sheet(page)).toBeHidden();
    };
    await again();
    await page.clock.setSystemTime(at("14:20", "2026-12-23"));
    await page.clock.runFor(20_000);
    await card(page).getByRole("button", { name: "Go on" }).click();
    await again();
  });

  test("it asks again when the app was closed right there", async ({ page, context, supabase }) => {
    await hard(page, supabase, context);
    await page.reload();
    await started(page);
    await page.clock.runFor(2_000);
    await expect(title(page)).toHaveText(ASK);
    await tap(page, "From the past, and I'm safe");
    await expect(title(page)).toHaveText("Questions 3 to 5 of about 10");
  });

  test("the open page too, however long it is", async ({ page, context, supabase }) => {
    const asked = await inPages(context);
    await open(page);
    await start(page);
    const long = `${HARD}. ${"Then it got better. ".repeat(900)}`.trim();
    await box(page, "Tell me about yourself").fill(long);
    await tap(page, "Next");
    await expect(title(page)).toHaveText(HELP);
    await tap(page, "Done");
    await tap(page, "From the past, and I'm safe");
    await expect(title(page)).toHaveText("Questions 3 and 4 of about 10");
    const told = talks(asked)[0].known.told as { answer: string }[];
    expect(told.map((t) => t.answer).join("")).toBe(long);
    await expect.poll(() => sql(supabase, "select id from mood_checks where deleted_at is null")).toEqual([]);
  });

  test("that only the AI saw: the same, with every answer of that page", async ({ page, context, supabase }) => {
    await settings(supabase, { memory: ABOUT });
    const asked = await inPages(context, (_, n) => (n === 2 ? { json: { danger: true } } : n === 3 ? { json: { questions: PAGES[1] } } : undefined));
    await open(page);
    await start(page);
    await box(page, PAGES[0][0]).fill("I saw no way on");
    await tap(page, "Next");
    await expect(title(page)).toHaveText(HELP);
    await expect.poll(saved(supabase)).toMatchObject([{ a: null, s: null }, { a: null, s: true }]);
    await tap(page, "Done");
    await expect(title(page)).toHaveText(ASK);
    await tap(page, "From the past, and I'm safe");
    await expect(title(page)).toHaveText("Questions 3 to 5 of about 10");
    expect(talks(asked)[2].known.told).toEqual([{ question: PAGES[0][0], answer: "I saw no way on", past: true }]);
  });
});

test("Not now hides it until the next day, and the third time for good", async ({ page }) => {
  await open(page, "14:20", "2026-12-21");
  for (const day of ["2026-12-21", "2026-12-22", "2026-12-23"]) {
    await page.clock.setSystemTime(at("14:20", day));
    await page.clock.runFor(20_000);
    await card(page).getByRole("button", { name: "Not now" }).click();
    await expect(card(page)).toHaveCount(0);
  }
  await page.clock.setSystemTime(at("14:20", "2026-12-24"));
  await page.clock.runFor(20_000);
  await expect(region(page, "For today")).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  await page.goto("/growth");
  await expect(region(page, "My profile").getByRole("button", { name: "Start" })).toBeVisible();
});

test("the samples have the shape that the talk needs", () => {
  expect("questions" in ANSWERS.talk && ANSWERS.talk.questions.length).toBeGreaterThan(0);
});
