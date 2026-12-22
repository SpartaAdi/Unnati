import type { Page } from "@playwright/test";
import { expect, test } from "./test";

const sky = (page: Page) => page.getByTestId("skyline");
const height = async (page: Page) => (await sky(page).boundingBox())!.height;
const front = (page: Page) => page.getByTestId("ridge-today").getAttribute("d");

test("it fills two fifths of the screen on Today", async ({ page }) => {
  await page.goto("/today");
  const share = (await height(page)) / page.viewportSize()!.height;
  expect(share).toBeGreaterThanOrEqual(0.38);
  expect(share).toBeLessThanOrEqual(0.42);
  await expect(page.getByRole("img", { name: "No check-ins yet today" })).toBeVisible();
});

test("on iPhone it makes room while you type, and Save still lands", async ({ page }) => {
  test.skip(page.viewportSize()!.width >= 1024, "the Mac has room for both");
  await page.goto("/dev-kit");
  const before = await height(page);
  await page.getByLabel("What happened?").focus();
  await expect.poll(() => height(page)).toBeLessThanOrEqual(72);
  await page.keyboard.insertText("typed");
  await page.getByRole("button", { name: "Save it" }).tap();
  await expect(page.getByTestId("saved").locator("li")).toHaveText(["typed"]);
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await expect.poll(() => height(page)).toBe(before);
});

test("a new check-in reshapes the ridge and is described in words", async ({ page }) => {
  await page.goto("/dev-kit");
  const level = await front(page);
  await page.getByRole("button", { name: "Add good" }).click();
  await expect(page.getByRole("img", { name: "1 check-in today: good at 10 am" })).toBeVisible();
  await expect.poll(() => front(page)).not.toBe(level);
  await page.getByRole("button", { name: "Add tough" }).click();
  await expect(
    page.getByRole("img", { name: "2 check-ins today: good at 10 am, tough at 2 pm" }),
  ).toBeVisible();
  await expect(page.getByTestId("mark")).toHaveCount(2);
});

test.describe("with Reduce Motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("the ridge changes without moving", async ({ page }) => {
    await page.goto("/dev-kit");
    await expect(page.getByRole("button", { name: "Add good" })).toBeVisible();
    const frames = await page.evaluate(async () => {
      const seen = new Set<string>();
      const path = document.querySelector('[data-testid="ridge-today"]')!;
      seen.add(path.getAttribute("d")!);
      [...document.querySelectorAll("button")].find((b) => b.textContent === "Add good")!.click();
      const end = performance.now() + 900;
      while (performance.now() < end) {
        await new Promise(requestAnimationFrame);
        seen.add(path.getAttribute("d")!);
      }
      return seen.size;
    });
    expect(frames).toBe(2);
  });
});
