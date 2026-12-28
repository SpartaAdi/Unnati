import type { Page } from "@playwright/test";
import { sourceOf, type FoundFact } from "../../src/lib/coach/facts";
import type { Origin } from "../../src/lib/coach/origin";
import { dayId } from "../../src/lib/store/local-store";
import { ANNA } from "../db/harness.ts";
import { comeBack, say, sheet, tap, title } from "./box";
import { answered, type Body, gemini, region, settings, type Supabase, wrote } from "./coach";
import { expect, FAILED_REQUEST, started, test } from "./test";

const at = (time: string, day = "2026-12-21") => new Date(`${day}T${time}:00+05:30`);
const ABOUT = "I teach maths at a school. When my sister calls late, I stay awake. My choir helps me on Tuesdays.";
const profile = (page: Page) => region(page, "My profile");
const part = (page: Page, name: string) => sheet(page).getByRole("region", { name, exact: true });
const line = (page: Page, text: string) => sheet(page).getByRole("listitem").filter({ hasText: text });
const sql = (supabase: Supabase, text: string, params: unknown[] = []) => supabase.db.as(ANNA).query(text, params);
const found = (inPart: FoundFact["part"], text: string, words: string, more: FoundFact["more"] = null): FoundFact => ({ part: inPart, line: text, more, from: [{ in: "about", n: 1, words }] });
const LINES: FoundFact[] = [
  found("short", "You teach maths and you sing.", "I teach maths"),
  found("people", "Your sister calls late.", "my sister calls late"),
  found("people", "You are awake for her.", "I stay awake"),
  found("drives", "If I sleep, I let her down.", "I stay awake", { trigger: "A late call", does: "I stay awake.", truer: "It can wait until morning." }),
  found("helps", "Your choir helps you.", "My choir helps me"),
];
const asks = (asked: Body[], kind = "profile") => asked.filter((a) => a.kind === kind) as (Body & { known: { profile?: { line: string; sure: boolean }[]; notMe?: string[]; told?: object[] } })[];
const answering = (lines: object[]) => (body: Body) => (body.kind === "profile" ? { json: { lines } } : {});
/** The talk is over, and this is what he told. */
const talked = (supabase: Supabase, memory: string | null = ABOUT) => settings(supabase, { memory, onboarded_at: "2026-12-20T09:00:00Z" });
/** A line that is there already. */
async function known(supabase: Supabase, fields: { part?: string; line: string; mine?: boolean | null; sources?: Origin[]; day?: string }) {
  const { part: inPart = "people", line: text, mine = null, sources = [], day = "2026-12-20" } = fields;
  const [{ id }] = (await sql(
    supabase,
    `insert into facts (id, local_date, created_at, updated_at, part, line, mine, sources)
     values (gen_random_uuid(), $1, $2, $2, $3, $4, $5, $6) returning id`,
    [day, at("10:00", day).toISOString(), inPart, text, mine, JSON.stringify(sources)],
  )) as { id: string }[];
  return id;
}
const lines = (supabase: Supabase) => () => sql(supabase, "select line, mine from facts where deleted_at is null order by created_at, line");

async function open(page: Page, time = "14:20") {
  await page.clock.install({ time: at(time) });
  await page.goto("/growth");
  await started(page);
  await page.waitForLoadState("networkidle");
}
const look = (page: Page) => profile(page).getByRole("button", { name: "Open" }).click();

test("after the talk it is written, and he goes through it line by line", async ({ page, context, supabase }) => {
  await talked(supabase);
  const asked = await gemini(context, answering(LINES));
  await open(page);
  await profile(page).getByRole("button", { name: "Write my profile" }).click();
  await expect(title(page)).toHaveText("My profile");
  await expect(part(page, "In short")).toContainText("You teach maths and you sing.");
  expect(asks(asked)).toHaveLength(1);
  await expect(part(page, "What drives me")).toContainText("If I sleep, I let her down.");
  await expect(part(page, "What drives me")).toContainText("It can wait until morning.");
  // His own words, on a tap.
  await line(page, "Your sister calls late.").getByRole("button", { name: "Your sister calls late." }).click();
  await expect(line(page, "Your sister calls late.")).toContainText("When my sister calls late, I stay awake.");
  await line(page, "Your sister calls late.").getByRole("button", { name: "Not me" }).click();
  await expect(line(page, "Your sister calls late.")).toHaveCount(0);
  await tap(page, "Undo");
  await expect(line(page, "Your sister calls late.")).toBeVisible();
  await line(page, "Your sister calls late.").getByRole("button", { name: "Not me" }).click();
  await line(page, "You are awake for her.").getByRole("button", { name: "That's me" }).click();
  await expect(line(page, "You are awake for her.").getByRole("button", { name: "That's me" })).toHaveCount(0);
  await expect
    .poll(lines(supabase))
    .toEqual([
      { line: "You teach maths and you sing.", mine: null },
      { line: "Your sister calls late.", mine: false },
      { line: "You are awake for her.", mine: true },
      { line: "If I sleep, I let her down.", mine: null },
      { line: "Your choir helps you.", mine: null },
    ]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await tap(page, "Close");
  await expect(profile(page)).toContainText("You teach maths and you sing.");
  await expect(profile(page)).toContainText("3 new lines to look at");
  // One place for what drives him.
  await expect(region(page, "What drives me")).toHaveCount(0);
  // From now on every request knows it.
  await page.goto("/today");
  await say(page, "She called at eleven again");
  await expect.poll(() => asks(asked, "tough").length).toBe(1);
  expect(asks(asked, "tough")[0].known.notMe).toEqual(["Your sister calls late."]);
  expect(asks(asked, "tough")[0].known.profile).toEqual([
    { part: "short", line: "You teach maths and you sing.", sure: false },
    { part: "people", line: "You are awake for her.", sure: true },
    { part: "helps", line: "Your choir helps you.", sure: false },
  ]);
});

test("the end of the talk leads straight to it, and to his 30 days", async ({ page, context, supabase }) => {
  await settings(supabase, { memory: ABOUT });
  await gemini(context, answering(LINES));
  await open(page);
  await profile(page).getByRole("button", { name: "Start" }).click();
  await expect(title(page)).toHaveText("Questions 1 and 2 of about 10");
  await tap(page, "That's enough");
  await expect(title(page)).toHaveText("My profile");
  await expect(part(page, "In short")).toContainText("You teach maths and you sing.");
  await tap(page, "Make my 30 days");
  await expect(title(page)).toHaveText("How do you see yourself?");
});

test("All of this is me, for one part at a time", async ({ page, context, supabase }) => {
  await talked(supabase);
  await gemini(context, answering(LINES));
  await open(page);
  await profile(page).getByRole("button", { name: "Write my profile" }).click();
  await part(page, "My people").getByRole("button", { name: "All of this is me" }).click();
  await expect(part(page, "My people").getByRole("button", { name: "Not me" })).toHaveCount(0);
  await expect(part(page, "What helps me").getByRole("button", { name: "Not me" })).toHaveCount(1);
  await expect
    .poll(() => sql(supabase, "select count(*)::int as n from facts where mine"))
    .toEqual([{ n: 2 }]);
});

test("he can say it better, close it, bring it back, delete it and add his own", async ({ page, supabase }) => {
  await talked(supabase);
  await known(supabase, { line: "Your sister calls late.", mine: true, day: "2026-11-20" });
  await open(page);
  await look(page);
  const one = line(page, "Your sister calls late.");
  await one.getByRole("button", { name: "Your sister calls late." }).click();
  await one.getByRole("button", { name: "Edit" }).click();
  await sheet(page).getByRole("textbox").fill("My sister calls late when she is worried.");
  await tap(page, "Save");
  const mine = line(page, "My sister calls late when she is worried.");
  await mine.getByRole("button", { name: "My sister calls late" }).click();
  await mine.getByRole("button", { name: "No longer true" }).click();
  await part(page, "My people").getByRole("button", { name: "Before" }).click();
  await expect(part(page, "My people")).toContainText("November to December 2026");
  await part(page, "My people").getByRole("button", { name: "True again" }).click();
  await expect(part(page, "My people").getByRole("button", { name: "Before" })).toHaveCount(0);
  await part(page, "Where I'm going").getByRole("button", { name: "Add" }).click();
  await part(page, "Where I'm going").getByRole("textbox").fill("I want to sing on a stage once.");
  await tap(page, "Save");
  await expect(part(page, "Where I'm going")).toContainText("I want to sing on a stage once.");
  await mine.getByRole("button", { name: "My sister calls late" }).click();
  await mine.getByRole("button", { name: "Delete" }).click();
  await expect(mine).toContainText("Delete this for good?");
  await mine.getByRole("button", { name: "Delete" }).click();
  await expect(mine).toHaveCount(0);
  await expect.poll(lines(supabase)).toEqual([{ line: "I want to sing on a stage once.", mine: true }]);
});

test("Tell me more adds to it, and only what is new", async ({ page, context, supabase }) => {
  await talked(supabase);
  await known(supabase, { line: "Your sister calls late.", mine: true });
  const more = { part: "helps", line: "Baking bread calms you.", more: null, from: [{ in: "told", n: 1, words: "baking bread calms me" }] };
  const asked = await gemini(context, answering([more, found("people", "Your sister calls late.", "my sister calls late")]));
  await open(page);
  await look(page);
  await tap(page, "Tell me more");
  await sheet(page).getByRole("textbox").fill("On Sundays baking bread calms me.");
  await tap(page, "Save");
  await expect(part(page, "What helps me")).toContainText("Baking bread calms you.");
  expect(asks(asked)[0].known).toMatchObject({
    told: [{ question: "More about you", answer: "On Sundays baking bread calms me." }],
    profile: [{ line: "Your sister calls late.", sure: true }],
  });
  await expect.poll(lines(supabase)).toHaveLength(2);
});

test("what he adds while it is written loses no line, and is read after that", async ({ page, context, supabase }) => {
  await talked(supabase);
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  const more = { part: "helps", line: "Baking bread calms you.", more: null, from: [{ in: "told", n: 1, words: "baking bread calms me" }] };
  const asked = await gemini(context, (body) =>
    body.kind !== "profile" ? {} : asks([body]).some((b) => b.known.told) ? { json: { lines: [more] } } : { json: { lines: LINES }, after: held },
  );
  await open(page);
  await profile(page).getByRole("button", { name: "Write my profile" }).click();
  await expect.poll(() => asks(asked).length).toBe(1);
  // Closed and opened again: the same request goes on.
  await tap(page, "Close");
  await profile(page).getByRole("button", { name: "Write my profile" }).click();
  await part(page, "Where I'm going").getByRole("button", { name: "Add" }).click();
  await part(page, "Where I'm going").getByRole("textbox").fill("I want to sing on a stage once.");
  await tap(page, "Save");
  await tap(page, "Tell me more");
  await sheet(page).getByLabel("Tell me more").fill("On Sundays baking bread calms me.");
  await tap(page, "Save");
  await expect(sheet(page).getByLabel("Tell me more")).toHaveCount(0);
  expect(asks(asked)).toHaveLength(1);
  release();
  await expect(part(page, "What helps me")).toContainText("Baking bread calms you.");
  await expect(part(page, "In short")).toContainText("You teach maths and you sing.");
  expect(asks(asked)).toHaveLength(2);
  expect(asks(asked)[1].known.profile).toHaveLength(5);
  await expect.poll(lines(supabase)).toHaveLength(7);
});

test("danger that the AI sees is about what is new, and nothing older goes", async ({ page, context, supabase }) => {
  await talked(supabase);
  const answer = "My choir meets on Tuesdays";
  const id = await answered(supabase, 1, "What helps you?", answer);
  await known(supabase, { part: "helps", line: "Tuesdays are for your choir.", mine: true, sources: [sourceOf("My choir meets", { table: "talk", id, text: answer })!] });
  let round = 0;
  const asked = await gemini(context, (body) => (body.kind === "profile" ? { json: ++round === 2 ? { danger: true } : { lines: round === 1 ? LINES : [] } } : {}));
  await open(page);
  await look(page);
  const tell = async (text: string) => {
    await tap(page, "Tell me more");
    await sheet(page).getByRole("textbox").fill(text);
    await tap(page, "Save");
  };
  await tell("On Sundays baking bread calms me.");
  await expect(part(page, "In short")).toContainText("You teach maths and you sing.");
  await tell("That winter I saw no way on.");
  await expect(page.getByRole("heading", { name: "You don't have to handle this alone." })).toBeVisible();
  await expect.poll(() => sql(supabase, "select note from mood_checks where deleted_at is null")).toEqual([{ note: "That winter I saw no way on." }]);
  await expect
    .poll(() => sql(supabase, "select answer from talk where answer is not null and deleted_at is null order by created_at"))
    .toEqual([{ answer }, { answer: "On Sundays baking bread calms me." }]);
  await tap(page, "Done");
  await expect(title(page)).toHaveText("Is this from the past, or is it now?");
  await expect.poll(() => sql(supabase, "select line from facts where mine and deleted_at is null")).toEqual([{ line: "Tuesdays are for your choir." }]);
  await tap(page, "From the past, and I'm safe");
  await expect.poll(() => asks(asked).length).toBe(3);
  expect(asks(asked)[2].known.told).toEqual([
    { question: "What helps you?", answer },
    { question: "More about you", answer: "On Sundays baking bread calms me." },
    { question: "More about you", answer: "That winter I saw no way on.", past: true },
  ]);
});

test("lines without a source in his words are left out, and he can try again", async ({ page, context, supabase }) => {
  await talked(supabase);
  let round = 0;
  await gemini(context, (body) => (body.kind === "profile" ? { json: { lines: ++round === 1 ? [LINES[0], found("now", "You are tired.", "I am always tired")] : LINES } } : {}));
  await open(page);
  await profile(page).getByRole("button", { name: "Write my profile" }).click();
  await expect(part(page, "In short")).toContainText("You teach maths and you sing.");
  await expect(sheet(page)).not.toContainText("You are tired.");
  await expect(sheet(page)).toContainText("I left out what I could not find in your own words.");
  await tap(page, "Try again");
  await expect(part(page, "What helps me")).toContainText("Your choir helps you.");
  await expect(sheet(page).getByRole("button", { name: "Try again" })).toHaveCount(0);
  await expect.poll(lines(supabase)).toHaveLength(5);
});

test.describe("no answer", () => {
  test.use({ expectedErrors: [FAILED_REQUEST] });
  test("is said, nothing is lost, and he can still write it himself", async ({ page, context, supabase }) => {
    await talked(supabase);
    let ready = false;
    await gemini(context, (body) => (body.kind === "profile" && ready ? { json: { lines: LINES } } : { status: 502 }));
    await open(page);
    await profile(page).getByRole("button", { name: "Write my profile" }).click();
    await expect(sheet(page)).toContainText("No answer this time. Nothing you told me is lost.");
    await expect(part(page, "My people").getByRole("button", { name: "Add" })).toBeVisible();
    ready = true;
    await tap(page, "Try again");
    await expect(part(page, "In short")).toContainText("You teach maths and you sing.");
  });
});

test("a line goes when the only thing it came from is deleted, on whichever device", async ({ page, supabase, otherDevice }) => {
  await talked(supabase);
  const answer = "My choir meets on Tuesdays";
  const id = await answered(supabase, 1, "What helps you?", answer);
  const source = sourceOf("My choir meets", { table: "talk", id, text: answer })!;
  const aboutId = await dayId(ANNA, "app_settings", "only");
  const both = [source, sourceOf("My choir helps", { table: "app_settings", id: aboutId, text: ABOUT })!];
  await known(supabase, { part: "helps", line: "Tuesdays are for your choir.", mine: true, sources: [source] });
  await known(supabase, { part: "helps", line: "Singing helps you.", mine: true, sources: both });
  await known(supabase, { part: "helps", line: "My own line.", mine: true });
  const other = await otherDevice();
  await open(other);
  await open(page);
  await look(page);
  await tap(page, "What you told me");
  const told = sheet(page).getByRole("region", { name: "What you told me" });
  await expect(told).toContainText("What helps you?");
  await expect(told).toContainText(answer);
  await told.getByRole("button", { name: "Delete answer" }).click();
  await told.getByRole("button", { name: "Delete answer" }).click();
  await expect(line(page, "Tuesdays are for your choir.")).toHaveCount(0);
  await expect(line(page, "Singing helps you.")).toBeVisible();
  await expect(line(page, "My own line.")).toBeVisible();
  await expect.poll(lines(supabase)).toHaveLength(2);
  await comeBack(other);
  await look(other);
  await expect(line(other, "Singing helps you.")).toBeVisible();
  await expect(line(other, "Tuesdays are for your choir.")).toHaveCount(0);
});

test("after he edits what he told, the quote is still found", async ({ page, supabase }) => {
  await talked(supabase);
  const id = await dayId(ANNA, "app_settings", "only");
  await known(supabase, { line: "Your sister calls late.", mine: true, sources: [sourceOf("my sister calls late", { table: "app_settings", id, text: ABOUT })!] });
  await open(page);
  await look(page);
  await tap(page, "What you told me");
  const told = sheet(page).getByRole("region", { name: "What you told me" });
  await told.getByRole("button", { name: "Edit" }).click();
  await told.getByRole("textbox").fill(`Something new comes first. ${ABOUT}`);
  await tap(page, "Save");
  await expect(told).toContainText("Something new comes first.");
  const one = line(page, "Your sister calls late.");
  await one.getByRole("button", { name: "Your sister calls late." }).click();
  await expect(one).toContainText("When my sister calls late, I stay awake.");
  await expect.poll(() => sql(supabase, "select memory from app_settings")).toEqual([{ memory: `Something new comes first. ${ABOUT}` }]);
});

test("an entry he keeps here later leaves its line here, and out of what is sent", async ({ page, context, supabase }) => {
  await talked(supabase, null);
  const note = "Rahul was cold to me at lunch";
  const id = await wrote(supabase, { day: "2026-12-20", time: "13:00", note });
  await known(supabase, { line: "Rahul can be cold.", mine: true, sources: [sourceOf("Rahul was cold", { table: "mood_checks", id, text: note })!] });
  await sql(supabase, `update mood_checks set review = coalesce(review, '{}') || '{"kept": true}', updated_at = now() where id = $1`, [id]);
  const asked = await gemini(context);
  await open(page);
  await look(page);
  await expect(line(page, "Rahul can be cold.")).toBeVisible();
  await page.goto("/today");
  await say(page, "The printer broke again");
  await expect.poll(() => asks(asked, "tough").length).toBe(1);
  expect(JSON.stringify(asked)).not.toContain("cold");
});

test("the eye covers it, and a day with something private asks nothing", async ({ page, context, supabase }) => {
  await talked(supabase);
  await known(supabase, { part: "short", line: "You teach maths and you sing.", mine: true });
  const asked = await gemini(context);
  await open(page);
  await expect(profile(page)).toContainText("You teach maths and you sing.");
  await page.getByRole("button", { name: "Cover this page" }).filter({ visible: true }).click();
  await expect(profile(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Show" }).filter({ visible: true }).click();
  await page.goto("/today");
  await say(page, "I want to end my life");
  await tap(page, "Done");
  await page.goto("/growth");
  await look(page);
  await expect(line(page, "You teach maths and you sing.")).toBeVisible();
  await expect(sheet(page).getByRole("button", { name: "Tell me more" })).toHaveCount(0);
  expect(asks(asked)).toEqual([]);
});
