import { expect, test } from "./test";

test("the first paint follows the system theme", async ({ page, colorScheme }) => {
  await page.goto("/today", { waitUntil: "domcontentloaded" });
  const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(background).toBe(colorScheme === "dark" ? "rgb(11, 33, 48)" : "rgb(255, 255, 255)");
});

test("the app speaks in Figtree, headings and his words are in Literata, and the page can be zoomed", async ({ page }) => {
  await page.goto("/today");
  await page.evaluate(() => document.fonts.ready);
  const font = (selector: string) => page.locator(selector).first().evaluate((e) => getComputedStyle(e).fontFamily);
  expect(await font("body")).toMatch(/^Figtree.*Mukta/);
  expect(await font("h1, h2")).toMatch(/^Literata.*Mukta/);
  await page.keyboard.press("n");
  expect(await font("textarea")).toMatch(/^Literata.*Mukta/);
  const viewport = await page.locator('meta[name="viewport"]').getAttribute("content");
  expect(viewport).toContain("viewport-fit=cover");
  expect(viewport).not.toMatch(/maximum-scale|user-scalable/);
});

test("it can be added to the home screen", async ({ page, request }) => {
  await page.goto("/today");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await (await request.get(href!)).json();
  expect(manifest).toMatchObject({ name: "Unnati", display: "standalone", start_url: "/today" });
  for (const icon of manifest.icons) expect((await request.get(icon.src)).status()).toBe(200);
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
});
