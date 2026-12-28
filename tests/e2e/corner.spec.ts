import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { note, sheet, tap, title } from "./box";
import type { Supabase } from "./coach";
import { expect, started, test } from "./test";

const NOW = new Date("2026-12-23T11:00:00+05:30"); // a Wednesday
async function open(page: Page, path = "/today") {
  await page.clock.install({ time: NOW });
  await page.goto(path);
  await started(page);
}
const shown = (page: Page) => page.locator("section[data-tab]:visible");
const eye = (page: Page) => shown(page).getByRole("button", { name: "Cover this page" });
const help = (page: Page) => shown(page).getByRole("button", { name: "How this page works" });
const go = (page: Page, name: string) => page.getByRole("navigation").getByRole("link", { name, exact: true }).click();

test("the eye covers what is his on every page, until he shows it", async ({ page, otherDevice }) => {
  await open(page);
  await note(page, "Tea with my wife");
  await expect(page.getByTestId("mark")).toHaveCount(1);
  await eye(page).click();
  await expect(eye(page)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Tea with my wife")).toBeHidden();
  await expect(page.getByTestId("mark")).toHaveCount(0);
  await expect(page.getByRole("img", { name: /check-in/ })).toHaveCount(0);
  for (const name of ["Growth", "Me"]) {
    await go(page, name);
    await expect(shown(page).getByRole("heading", { name, level: 1 })).toBeVisible();
    await expect(shown(page).getByRole("heading", { level: 2 })).toHaveCount(0);
  }
  // Nothing under the cover can be reached with the keyboard either.
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest("[data-under-cover]"))).toBe(false);
  }

  // After a reload it is covered before the page is painted.
  await page.addInitScript(() => {
    new MutationObserver((_, watch) => {
      if (!document.querySelector("main")) return;
      (window as unknown as { covered: boolean }).covered = "covered" in document.documentElement.dataset;
      watch.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto("/today");
  expect(await page.evaluate(() => (window as unknown as { covered: boolean }).covered)).toBe(true);
  await started(page);
  await expect(page.getByText("Tea with my wife")).toBeHidden();
  const other = await otherDevice();
  await open(other);
  await expect(eye(other)).toHaveAttribute("aria-pressed", "false");

  await shown(page).getByRole("button", { name: "Show", exact: true }).click();
  await expect(page.getByText("Tea with my wife")).toBeVisible();
  await expect(page.getByTestId("mark")).toHaveCount(1);
  await expect(eye(page)).toHaveAttribute("aria-pressed", "false");
});

test("the question mark explains the page he is on, and answers from the device", async ({ page }) => {
  await open(page, "/growth");
  await help(page).click();
  await expect(title(page)).toHaveText("How Growth works");
  await expect(sheet(page).getByRole("list", { name: "This page" }).getByRole("listitem")).toHaveCount(3);
  await page.waitForLoadState("networkidle");
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await sheet(page).getByLabel("Ask").fill("how do I change the reminder time");
  await expect(sheet(page).getByRole("term").first()).toHaveText("How do I change my reminder times?");
  await sheet(page).getByLabel("Ask").fill("xylophone");
  await expect(sheet(page).getByRole("status")).toHaveText("Nothing on that. Try one word, like reminder or levels.");
  expect(requests).toEqual([]);
  await tap(page, "Close");
  await go(page, "Me");
  await help(page).click();
  await expect(title(page)).toHaveText("How Me works");
  await expect(sheet(page).getByLabel("Ask")).toHaveValue("");
});

test("words that sound unsafe bring a person, not an answer, and are kept nowhere", async ({ page, supabase }) => {
  await open(page);
  await help(page).click();
  await sheet(page).getByLabel("Ask").fill("I want to end my life");
  await expect(sheet(page).getByRole("term")).toHaveCount(0);
  await sheet(page).getByRole("button", { name: "Talk to someone" }).click();
  await expect(title(page)).toHaveText("You don't have to handle this alone.");
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("end my life");
  expect(await (supabase as Supabase).db.as(ANNA).query("select 1 from mood_checks")).toHaveLength(0);
});

test("both buttons are easy to hit and never on top of the title", async ({ page }) => {
  for (const path of ["/today", "/growth", "/me"]) {
    await open(page, path);
    const [a, b, h1] = await Promise.all([help(page).boundingBox(), eye(page).boundingBox(), shown(page).locator("h1").evaluate((h) => {
      const range = document.createRange();
      range.selectNodeContents(h);
      const { x, y, width } = range.getBoundingClientRect();
      // Where the letters begin: every font has its own empty room above them.
      const pen = document.createElement("canvas").getContext("2d")!;
      const { fontWeight, fontSize, fontFamily } = getComputedStyle(h);
      pen.font = `${fontWeight} ${fontSize} ${fontFamily}`;
      const { fontBoundingBoxAscent, actualBoundingBoxAscent } = pen.measureText(h.textContent!);
      return { x, width, top: y + fontBoundingBoxAscent - actualBoundingBoxAscent };
    })]);
    for (const box of [a!, b!]) {
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
      const apart = box.x >= h1.x + h1.width || box.y + box.height <= h1.top;
      expect(apart, path).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});
