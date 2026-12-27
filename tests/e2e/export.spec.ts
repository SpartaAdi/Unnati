import { readFile } from "node:fs/promises";
import { note } from "./box";
import { nobody, region } from "./coach";
import { expect, started, test } from "./test";

test("he can take everything with him, as text and as data", async ({ page, supabase }) => {
  await nobody(supabase); // so that every request seen here is one the copy made
  const phone = page.viewportSize()!.width < 1024;
  await page.addInitScript(() => {
    const shared: { name: string; text: string }[] = [];
    Object.assign(window, { shared });
    navigator.canShare = () => true;
    navigator.share = async (what) => {
      for (const file of what!.files!) shared.push({ name: file.name, text: await file.text() });
    };
  });
  await page.clock.install({ time: new Date("2026-12-23T11:00:00+05:30") });
  await page.goto("/me");
  await started(page);
  await note(page, "Tea with my wife");
  await page.waitForLoadState("networkidle");
  const requests: string[] = [];
  page.on("request", (r) => !r.url().startsWith("blob:") && requests.push(r.url()));

  const take = async (button: string) => {
    const press = region(page, "My copy").getByRole("button", { name: button }).click();
    if (phone) {
      await press;
      await expect.poll(() => page.evaluate(() => (window as unknown as { shared: unknown[] }).shared.length)).toBeGreaterThan(0);
      return page.evaluate(() => (window as unknown as { shared: { name: string; text: string }[] }).shared.pop()!);
    }
    const [download] = await Promise.all([page.waitForEvent("download"), press]);
    return { name: download.suggestedFilename(), text: await readFile(await download.path(), "utf8") };
  };
  const text = await take("To read");
  expect(text.name).toBe("unnati-2026-12-23.md");
  expect(text.text).toMatch(/- 11:00 am, good.*: Tea with my wife/);
  const data = await take("All the data");
  expect(data.name).toBe("unnati-2026-12-23.json");
  expect(JSON.parse(data.text).records.mood_checks[0].note).toBe("Tea with my wife");
  expect(requests).toEqual([]);
});

test("putting the share sheet away is no error", async ({ page }) => {
  test.skip(page.viewportSize()!.width >= 1024, "only on a phone");
  await page.addInitScript(() => {
    navigator.canShare = () => true;
    navigator.share = () => Promise.reject(new DOMException("Put away", "AbortError"));
  });
  await page.goto("/me");
  await started(page);
  await region(page, "My copy").getByRole("button", { name: "To read" }).click();
  await expect(region(page, "My copy").getByRole("alert")).toHaveCount(0);
});
