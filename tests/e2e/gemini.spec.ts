import type { BrowserContext } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { say, sheet, tap, title } from "./box";
import { expect, FAILED_REQUEST, started, test } from "./test";

const at = (time: string, day = "2026-12-21") => new Date(`${day}T${time}:00+05:30`);
const NOTE = { focus: "If I'm cut off, I finish my point.", note: "Not heard came up today. Say one line early tomorrow." };
const SUPABASE = "http://127.0.0.1:54329";

/** As if he had said yes in the morning. */
const allow = (supabase: { db: { as(user: string): { query(sql: string): Promise<unknown> } } }) =>
  supabase.db
    .as(ANNA)
    .query(
      "insert into app_settings (id, local_date, gemini_since, gemini_answered_at) values (gen_random_uuid(), '2026-12-21', '2026-12-21T03:30:00Z', '2026-12-21T03:30:00Z')",
    );

/** Answers for Gemini, and keeps every request that is not to his own database. */
async function gemini(context: BrowserContext, answer: { status: number; json?: object }) {
  const sent: string[] = [];
  context.on("request", (r) => {
    if (!r.url().startsWith(SUPABASE)) sent.push(`${r.url()} ${r.postData() ?? ""}`);
  });
  const asked: { auth: string; body: Record<string, unknown> }[] = [];
  await context.route("**/api/note", (route) => {
    const request = route.request();
    asked.push({ auth: request.headers().authorization ?? "", body: request.postDataJSON() });
    return route.fulfill({ status: answer.status, json: answer.json });
  });
  return { sent, asked };
}

test("without his yes nothing is asked, in the evening either", async ({ page, context }) => {
  const { asked } = await gemini(context, { status: 200, json: NOTE });
  await page.clock.install({ time: at("21:05") });
  await page.goto("/today");
  await started(page);
  await say(page, "They cut me off again");
  await tap(page, "Later");
  await page.getByRole("region", { name: "Close the day" }).getByRole("button", { name: "Start" }).click();
  await tap(page, "Skip");
  await tap(page, "Skip");
  await tap(page, "Close the day");
  await expect(sheet(page)).toBeHidden();
  expect(asked).toHaveLength(0);
});

test("once an evening Gemini gets labels, never words, and its note is there in the morning", async ({ page, context, supabase }) => {
  await allow(supabase);
  const { sent, asked } = await gemini(context, { status: 200, json: NOTE });
  await page.clock.install({ time: at("14:20") });
  await page.goto("/today");
  await started(page);
  await say(page, "Vikram cut me off in the Zanzibar review");
  await tap(page, "Later");
  expect(asked).toHaveLength(0); // not during the day
  await page.clock.setSystemTime(at("21:05"));
  await page.clock.runFor(20_000);
  await page.getByRole("region", { name: "Close the day" }).getByRole("button", { name: "Start" }).click();
  await sheet(page).getByRole("textbox").fill("Pistachio kulfi with my wife");
  await tap(page, "Good");
  await expect(title(page)).toHaveText("One good thing");
  await expect.poll(() => asked.length).toBe(1);
  await sheet(page).getByRole("textbox").fill("Marigolds on the balcony");
  await tap(page, "Save");
  await tap(page, NOTE.focus);
  await expect(sheet(page).getByLabel("Your 1 focus")).toHaveValue(NOTE.focus);
  await tap(page, "Close the day");
  await expect
    .poll(() => supabase.db.as(ANNA).query("select focus, do_line from daily_cards"))
    .toEqual([{ focus: NOTE.focus, do_line: NOTE.note }]);

  expect(asked).toHaveLength(1);
  expect(asked[0].auth).toMatch(/^Bearer .+/);
  expect(asked[0].body).toMatchObject({ good: 1, tough: 1, came_up: [{ pattern: "unheard", times: 1 }] });
  for (const word of ["Vikram", "Zanzibar", "Pistachio", "Marigolds"]) expect(sent.join("\n")).not.toContain(word);

  await page.clock.setSystemTime(at("08:00", "2026-12-22"));
  await page.clock.runFor(20_000);
  await expect(page.getByRole("region", { name: "Good morning" })).toContainText(NOTE.note);
});

test("Me shows the exact lines Gemini gets", async ({ page }) => {
  await page.clock.install({ time: at("14:20") });
  await page.goto("/today");
  await started(page);
  await say(page, "Vikram cut me off in the review");
  await tap(page, "Later");
  await page.goto("/me");
  const section = page.getByRole("region", { name: "What Gemini gets" });
  await expect(section).toContainText("Your words never go to Google");
  await expect(section.getByRole("listitem").filter({ hasText: "Not heard: once" })).toBeVisible();
  await expect(section).not.toContainText("Vikram");
});

test("unsafe words mean no request at all", async ({ page, context, supabase }) => {
  await allow(supabase);
  const { asked } = await gemini(context, { status: 200, json: NOTE });
  await page.clock.install({ time: at("21:05") });
  await page.goto("/today");
  await started(page);
  await say(page, "I want to end my life");
  await expect(title(page)).toHaveText("You don't have to handle this alone.");
  await tap(page, "Done");
  await page.getByRole("region", { name: "Close the day" }).getByRole("button", { name: "Start" }).click();
  await tap(page, "Skip");
  await tap(page, "Skip");
  await tap(page, "Close the day");
  await expect(sheet(page)).toBeHidden();
  expect(asked).toHaveLength(0);
});

test.describe("when Gemini is down", () => {
  test.use({ expectedErrors: [FAILED_REQUEST] });
  test("the evening goes on, with the app's own focus", async ({ page, context, supabase }) => {
    await allow(supabase);
    const { asked } = await gemini(context, { status: 502, json: { error: "No answer" } });
    await page.clock.install({ time: at("21:05") });
    await page.goto("/today");
    await started(page);
    await say(page, "They cut me off again");
    await tap(page, "Later");
    await page.getByRole("region", { name: "Close the day" }).getByRole("button", { name: "Start" }).click();
    await tap(page, "Skip");
    await expect.poll(() => asked.length).toBe(1);
    await tap(page, "Skip");
    await tap(page, "Close the day");
    await expect(sheet(page)).toBeHidden();
    await expect
      .poll(() => supabase.db.as(ANNA).query("select focus is not null f, do_line from daily_cards"))
      .toEqual([{ f: true, do_line: null }]);
  });
});
