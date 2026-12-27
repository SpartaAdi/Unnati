import { ANSWERS } from "../unit/coach/ask-samples";
import { say, sheet, tap } from "./box";
import { allow, gemini, region } from "./coach";
import { expect, FAILED_REQUEST, started, test } from "./test";

const NOT_CONNECTED = "is connected yet. The app uses its own advice.";
const WHO = "Who answers";

test("an example sends only invented words", async ({ page, context }) => {
  const asked = await gemini(context);
  await page.goto("/today");
  await started(page);
  await say(page, "Zubeda was cold to me at lunch");
  await expect.poll(() => asked.length).toBe(1);
  await page.keyboard.press("Escape");
  await page.goto("/me");
  await region(page, WHO).getByRole("button", { name: "Try an example" }).click();
  await expect(sheet(page)).toContainText("Example 1 of 30");
  await expect(sheet(page)).toContainText("Rakesh changed the review to 4 pm");
  await expect(sheet(page)).toContainText("That your view does not matter to them.");
  expect(asked).toHaveLength(2);
  expect(JSON.stringify(asked[1])).toContain("Rakesh changed the review");
  expect(JSON.stringify(asked[1])).not.toMatch(/Zubeda|lunch/);
  expect(asked[1].known).toMatchObject({ digest: { good: 0, tough: 0 } });

  await tap(page, "Feels wrong");
  await expect(sheet(page)).toContainText("Example 2 of 30");
  await tap(page, "Feels right");
  await expect(sheet(page)).toContainText("Example 3 of 30");
  await expect(sheet(page)).toContainText("Wrong so far: 1");
  await expect(sheet(page)).toContainText(ANSWERS.good && "You said it the same day, in one line.");
  await page.keyboard.press("Escape");
  await expect(region(page, WHO)).toContainText("Last answer");
  // He can go on where he stopped.
  await region(page, WHO).getByRole("button", { name: "Try an example" }).click();
  await expect(sheet(page)).toContainText("Example 3 of 30");
});

test("the last example says which ones felt wrong", async ({ page, context }) => {
  await gemini(context);
  await page.goto("/me");
  await started(page);
  await page.evaluate(() =>
    localStorage.setItem("unnati:gemini", JSON.stringify({ judged: Object.fromEntries(Array.from({ length: 29 }, (_, i) => [i, i !== 4])) })),
  );
  await region(page, WHO).getByRole("button", { name: "Try an example" }).click();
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
  await region(page, WHO).getByRole("button", { name: "Try an example" }).click();
  await expect(sheet(page)).toContainText(NOT_CONNECTED);
});

test.describe("when the AI is down", () => {
  test.use({ expectedErrors: [FAILED_REQUEST] });
  test("an example can be tried again", async ({ page, context }) => {
    await gemini(context, (_, count) => (count === 1 ? { status: 502, json: { error: "No answer" } } : {}));
    await page.goto("/me");
    await started(page);
    await region(page, WHO).getByRole("button", { name: "Try an example" }).click();
    await expect(sheet(page)).toContainText("No answer this time.");
    await tap(page, "Try again");
    await expect(sheet(page)).toContainText("Under it");
  });
});

test("after a private entry there are no examples that day", async ({ page, context, supabase }) => {
  await allow(supabase);
  const asked = await gemini(context);
  await page.goto("/today");
  await started(page);
  await say(page, "I want to end my life");
  await tap(page, "Done");
  await page.goto("/me");
  await expect(region(page, WHO).getByRole("radio", { name: "Claude" })).toBeChecked();
  await expect(region(page, WHO).getByRole("button", { name: "Try an example" })).toHaveCount(0);
  await expect(region(page, WHO).getByRole("button", { name: /up to speed/ })).toHaveCount(0);
  expect(asked).toEqual([]);
});
