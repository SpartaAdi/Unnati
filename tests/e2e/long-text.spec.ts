import type { Page } from "@playwright/test";
import { expect, test } from "./test";

const box = (page: Page) => page.getByLabel("What happened?");
const save = (page: Page) => page.getByRole("button", { name: "Save it" });
const saved = (page: Page) => page.getByTestId("saved").locator("li");
const MIXED = "Aaj meeting mein मैं ठीक हूँ.\nSecond line 🙂\n\n<b>not bold</b>\n";
const dictation = MIXED + "a".repeat(14_900 - MIXED.length);

test("a long dictation arrives whole, in one go or pasted", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/dev-kit");
  await box(page).click();
  await box(page).evaluate((e) => ((e as HTMLElement & { mark?: number }).mark = 1));
  await page.keyboard.insertText(dictation);
  await expect(box(page)).toHaveValue(dictation);
  await expect(box(page)).toBeFocused();
  expect(await box(page).evaluate((e) => (e as HTMLElement & { mark?: number }).mark)).toBe(1);

  await box(page).fill("");
  await page.evaluate((text) => navigator.clipboard.writeText(text), dictation);
  await page.keyboard.press("ControlOrMeta+v");
  await expect(box(page)).toHaveValue(dictation);
  await expect(saved(page)).toHaveCount(0);
});

test("too much text is kept, counted and held back", async ({ page }) => {
  await page.goto("/dev-kit");
  await box(page).click();
  await page.keyboard.insertText("b".repeat(15_120));
  await expect(box(page)).toHaveValue("b".repeat(15_120));
  await expect(page.getByText("120 characters over")).toBeVisible();
  await expect(save(page)).toBeDisabled();
  await box(page).fill("b".repeat(15_000));
  await expect(page.getByText("characters over")).toHaveCount(0);
  await expect(save(page)).toBeEnabled();
});

test("text survives the app being closed, until it is saved", async ({ page }) => {
  await page.goto("/dev-kit");
  await box(page).click();
  await page.keyboard.insertText("half a thought");
  await page.reload();
  await expect(box(page)).toHaveValue("half a thought");
  await save(page).click();
  await expect(saved(page)).toHaveText(["half a thought"]);
  await expect(box(page)).toHaveValue("");
  await page.reload();
  await expect(box(page)).toHaveValue("");
});

test("a failed save keeps the text and says so", async ({ page }) => {
  await page.goto("/dev-kit?save=fail");
  await box(page).fill("keep me");
  await save(page).click();
  await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveText("Couldn't save. Your text is still here.");
  await expect(box(page)).toHaveValue("keep me");
  await expect(save(page)).toBeEnabled();
  await page.reload();
  await expect(box(page)).toHaveValue("keep me");
});

test("two quick taps save once, and words added meanwhile stay", async ({ page }) => {
  await page.goto("/dev-kit?save=slow");
  await box(page).fill("once");
  await save(page).evaluate((b: HTMLButtonElement) => {
    b.click();
    b.click();
  });
  await box(page).press("End");
  await page.keyboard.insertText(" and more");
  await expect(saved(page)).toHaveText(["once"]);
  await page.waitForTimeout(700);
  await expect(saved(page)).toHaveCount(1);
  await expect(box(page)).toHaveValue("once and more");
});

test("Enter adds a line; blank text cannot be saved", async ({ page }) => {
  await page.goto("/dev-kit");
  await box(page).click();
  await expect(save(page)).toBeDisabled();
  await page.keyboard.type("  ");
  await page.keyboard.press("Enter");
  await expect(save(page)).toBeDisabled();
  await page.keyboard.type("two");
  await expect(box(page)).toHaveValue("  \ntwo");
  await expect(saved(page)).toHaveCount(0);
  await save(page).click();
  await expect(saved(page)).toHaveText(["two"]);
});

test("the box is roomy and grows with the text", async ({ page }) => {
  await page.goto("/dev-kit");
  const look = () =>
    box(page).evaluate((e) => {
      const s = getComputedStyle(e);
      const text = e.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom);
      return {
        size: s.fontSize,
        lines: text / parseFloat(s.lineHeight),
        inner: e.scrollHeight - e.clientHeight,
      };
    });
  const empty = await look();
  expect(empty.size).toBe("17px");
  expect(empty.lines).toBeGreaterThanOrEqual(page.viewportSize()!.width < 1024 ? 4.99 : 6.99);
  await box(page).fill("line\n".repeat(30) + "word ".repeat(100));
  const full = await look();
  expect(full.lines).toBeGreaterThan(30);
  expect(full.inner).toBeLessThanOrEqual(0);
});
