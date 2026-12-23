import { ANSWERS } from "../unit/coach/ask-samples";
import { ANNA } from "../db/harness.ts";
import { say, sheet, tap, title } from "./box";
import { allow, gemini, region } from "./coach";
import { expect, FAILED_REQUEST, started, test } from "./test";

const NOT_CONNECTED = "Not connected yet. The app uses its own advice.";
const settings = "select gemini_since is not null as yes, gemini_answered_at is not null as answered, hidden_names from app_settings";

test("opening Me asks Gemini nothing, and says that it reads nothing", async ({ page, context }) => {
  const asked = await gemini(context);
  await page.goto("/me");
  await started(page);
  await expect(region(page, "Gemini")).toContainText("Gemini reads nothing of yours.");
  await expect(region(page, "Gemini")).toContainText(NOT_CONNECTED);
  await page.waitForLoadState("networkidle");
  expect(asked).toEqual([]);
});

test("an example can be tried before he says yes, and sends only invented words", async ({ page, context }) => {
  const asked = await gemini(context);
  await page.goto("/today");
  await started(page);
  await say(page, "Zubeda was cold to me at lunch");
  await page.keyboard.press("Escape");
  await page.goto("/me");
  await region(page, "Gemini").getByRole("button", { name: "Try an example" }).click();
  await expect(sheet(page)).toContainText("Example 1 of 30");
  await expect(sheet(page)).toContainText("Rakesh changed the review to 4 pm");
  await expect(sheet(page)).toContainText("That your view does not matter to them.");
  await expect(sheet(page)).toContainText("Rakesh, let me finish this point, then I want your view.");
  expect(asked).toHaveLength(1);
  expect(JSON.stringify(asked[0])).toContain("[Person 1] changed the review");
  expect(JSON.stringify(asked[0])).not.toMatch(/Rakesh|Zubeda|lunch/);
  expect(asked[0].known).toMatchObject({ digest: { good: 0, tough: 0 } });

  await tap(page, "Feels wrong");
  await expect(sheet(page)).toContainText("Example 2 of 30");
  await tap(page, "Feels right");
  await expect(sheet(page)).toContainText("Example 3 of 30");
  await expect(sheet(page)).toContainText("Wrong so far: 1");
  await expect(sheet(page)).toContainText(ANSWERS.good && "You said it the same day, in one line.");
  await page.keyboard.press("Escape");
  await expect(region(page, "Gemini")).toContainText("Last answered");
  // He can go on where he stopped.
  await region(page, "Gemini").getByRole("button", { name: "Try an example" }).click();
  await expect(sheet(page)).toContainText("Example 3 of 30");
});

test("the last example says which ones felt wrong", async ({ page, context }) => {
  await gemini(context);
  await page.goto("/me");
  await started(page);
  await page.evaluate(() =>
    localStorage.setItem("unnati:gemini", JSON.stringify({ judged: Object.fromEntries(Array.from({ length: 29 }, (_, i) => [i, i !== 4])) })),
  );
  await region(page, "Gemini").getByRole("button", { name: "Try an example" }).click();
  await expect(sheet(page)).toContainText("Example 30 of 30");
  await tap(page, "Feels wrong");
  await expect(sheet(page)).toContainText("2 of 30 felt wrong: 5, 30.");
  await tap(page, "Start again");
  await expect(sheet(page)).toContainText("Example 1 of 30");
});

test("without a key it says so", async ({ page, context }) => {
  await gemini(context, () => ({ status: 204 }));
  await page.goto("/me");
  await started(page);
  await region(page, "Gemini").getByRole("button", { name: "Try an example" }).click();
  await expect(sheet(page)).toContainText(NOT_CONNECTED);
});

test.describe("when Gemini is down", () => {
  test.use({ expectedErrors: [FAILED_REQUEST] });
  test("an example can be tried again", async ({ page, context }) => {
    await gemini(context, (_, count) => (count === 1 ? { status: 502, json: { error: "No answer" } } : {}));
    await page.goto("/me");
    await started(page);
    await region(page, "Gemini").getByRole("button", { name: "Try an example" }).click();
    await expect(sheet(page)).toContainText("No answer this time.");
    await tap(page, "Try again");
    await expect(sheet(page)).toContainText("Under it");
  });
});

test("his yes is saved, reaches the other device, and can be taken back", async ({ page, supabase, otherDevice }) => {
  await page.goto("/me");
  await started(page);
  await region(page, "Gemini").getByRole("button", { name: "Let Gemini read my words" }).click();
  await expect(title(page)).toHaveText("Let Gemini read my words?");
  await expect(sheet(page)).toContainText("Google may use the text, and people there may read it.");
  await expect(sheet(page)).toContainText("What was sent can't be called back.");
  // Typed but not added: Yes takes it along.
  await sheet(page).getByLabel("Names to always hide").fill("Kulfi, bright path");
  await tap(page, "Yes");
  await expect(sheet(page)).toBeHidden();
  await expect(region(page, "Gemini")).toContainText("Gemini reads what you write");
  await expect
    .poll(() => supabase.db.as(ANNA).query(settings))
    .toEqual([{ yes: true, answered: true, hidden_names: ["Kulfi", "bright path"] }]);

  const other = await otherDevice();
  await other.goto("/me");
  await expect(region(other, "Gemini")).toContainText("Gemini reads what you write");
  await region(other, "Gemini").getByRole("button", { name: "Remove Kulfi" }).click();
  await region(other, "Gemini").getByRole("button", { name: "Turn off" }).click();
  await expect(region(other, "Gemini")).toContainText("Gemini reads nothing of yours.");
  await expect
    .poll(() => supabase.db.as(ANNA).query(settings))
    .toEqual([{ yes: false, answered: true, hidden_names: ["bright path"] }]);
});

test("his No is an answer too", async ({ page, supabase }) => {
  await page.goto("/me");
  await started(page);
  await region(page, "Gemini").getByRole("button", { name: "Let Gemini read my words" }).click();
  await tap(page, "No, keep them here");
  await expect(sheet(page)).toBeHidden();
  await expect.poll(() => supabase.db.as(ANNA).query(settings)).toMatchObject([{ yes: false, answered: true }]);
});

test("his latest entry can be seen the way Google sees it, and a missed name hidden with one tap", async ({ page, context }) => {
  const asked = await gemini(context);
  await page.goto("/today");
  await started(page);
  await say(page, "Vikram took the kulfi account from me");
  await page.keyboard.press("Escape");
  await page.goto("/me");
  const section = region(page, "Gemini");
  await section.getByRole("button", { name: "Show my latest entry as Google sees it" }).click();
  await expect(section).toContainText("[Person 1] took the kulfi account from me");
  await expect(section).not.toContainText("Vikram");
  await section.getByRole("button", { name: "Hide kulfi" }).click();
  await expect(section).toContainText("[Person 1] took the [Name 1] account from me");
  await expect(section.getByRole("button", { name: "Hide kulfi" })).toHaveCount(0);
  await expect(section.getByRole("button", { name: "Remove kulfi" })).toBeVisible();
  expect(asked).toEqual([]);
});

test("after a private entry there are no examples that day", async ({ page, context, supabase }) => {
  await allow(supabase);
  await gemini(context);
  await page.goto("/today");
  await started(page);
  await say(page, "I want to end my life");
  await tap(page, "Done");
  await page.goto("/me");
  await expect(region(page, "Gemini")).toContainText("Gemini reads what you write");
  await expect(region(page, "Gemini").getByRole("button", { name: "Try an example" })).toHaveCount(0);
});
