import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { expect, started, test } from "./test";

const at = (time: string, day = "2026-12-21") => new Date(`${day}T${time}:00+05:30`);
const openMe = (page: Page) => page.getByRole("link", { name: "Me", exact: true }).filter({ visible: true }).click();
const section = (page: Page) => page.getByRole("region", { name: "Reminders" });
const settings = "select slot_times, repeat_minutes, repeat_count from app_settings";

test("he can change a time, and Today follows on every device", async ({ page, supabase, otherDevice }) => {
  await page.clock.install({ time: at("11:00") });
  await page.goto("/me");
  await started(page);
  await expect(section(page).getByLabel("First")).toHaveValue("10:00");
  await expect(section(page).getByLabel("Evening")).toHaveValue("21:00");
  await section(page).getByLabel("Second").fill("14:30");
  await expect
    .poll(() => supabase.db.as(ANNA).query("select slot_times from app_settings"))
    .toEqual([{ slot_times: ["10:00", "14:30", "18:00", "21:00"] }]);
  await page.reload();
  await expect(section(page).getByLabel("Second")).toHaveValue("14:30");
  await page.goto("/today");
  await expect(page.getByRole("region", { name: "How is it going so far?" })).toBeVisible();

  const other = await otherDevice();
  await other.clock.install({ time: at("08:00") });
  await other.goto("/me");
  await expect(section(other).getByLabel("Second")).toHaveValue("14:30");
  await other.goto("/today");
  await expect(other.getByText("Next check-in at 10 am")).toBeVisible();
  await other.clock.setSystemTime(at("18:05"));
  await other.clock.runFor(20_000);
  await expect(other.getByRole("region", { name: "How is it going so far?" })).toBeVisible();
});

test("times that are too close are not saved, and it says why", async ({ page, supabase }) => {
  await page.goto("/me");
  await section(page).getByLabel("Second").fill("10:30");
  await expect(section(page).getByText("Not saved yet. Keep them in order, at least an hour apart.")).toBeVisible();
  await section(page).getByLabel("First").fill("09:00");
  await expect(section(page).getByText("Not saved yet.")).toHaveCount(0);
  await expect
    .poll(() => supabase.db.as(ANNA).query("select slot_times from app_settings"))
    .toEqual([{ slot_times: ["09:00", "10:30", "18:00", "21:00"] }]);
});

test("he can remove a check-in, and add it again", async ({ page, supabase }) => {
  const times = () => supabase.db.as(ANNA).query("select slot_times from app_settings");
  const button = (name: string) => section(page).getByRole("button", { name, exact: true });
  await page.clock.install({ time: at("14:30") });
  await page.goto("/me");
  await started(page);
  await expect(button("Add a check-in")).toHaveCount(0);
  await button("Remove the 2 pm check-in").click();
  await expect.poll(times).toEqual([{ slot_times: ["10:00", "", "18:00", "21:00"] }]);
  await expect(section(page).getByLabel("Second")).toHaveValue("18:00");
  await expect(section(page).getByLabel("Third")).toHaveCount(0);
  await expect(button("Add a check-in")).toBeFocused();
  await button("Remove the 10 am check-in").click();
  await expect(section(page).getByLabel("Check-in", { exact: true })).toHaveValue("18:00");
  await expect.poll(times).toEqual([{ slot_times: ["", "", "18:00", "21:00"] }]);

  // Today follows, and it is still like that after a new start.
  await page.goto("/today");
  await expect(page.getByText("Next check-in at 6 pm")).toBeVisible();
  await page.goto("/me");
  await expect(section(page).getByRole("button", { name: /^Remove/ })).toHaveCount(1);
  await expect(section(page).getByRole("button", { name: "Remove the 9 pm check-in" })).toHaveCount(0);

  await button("Remove the 6 pm check-in").click();
  await expect(section(page).getByLabel("Evening")).toHaveValue("21:00");
  await button("Add a check-in").click();
  await expect(section(page).getByLabel("Check-in", { exact: true })).toHaveValue("10:00");
  await button("Add a check-in").click();
  await button("Add a check-in").click();
  await expect(button("Add a check-in")).toHaveCount(0);
  await expect(section(page).getByLabel("Third")).toBeFocused();
  await expect.poll(times).toEqual([{ slot_times: ["10:00", "14:00", "18:00", "21:00"] }]);
});

test("a time he empties while typing is not a check-in he removed", async ({ page, supabase }) => {
  await page.goto("/me");
  await started(page);
  await section(page).getByLabel("Second").fill("");
  await expect(section(page).getByText("Not saved yet. Fill in every time.")).toBeVisible();
  await expect(section(page).getByLabel("Third")).toHaveValue("18:00");
  // Removing it is one way out.
  await section(page).getByRole("button", { name: "Remove this check-in" }).click();
  await expect(section(page).getByText("Not saved yet.")).toHaveCount(0);
  await expect
    .poll(() => supabase.db.as(ANNA).query("select slot_times from app_settings"))
    .toEqual([{ slot_times: ["10:00", "", "18:00", "21:00"] }]);
});

test("without room for one more it says what to do", async ({ page }) => {
  await page.goto("/me");
  await started(page);
  await section(page).getByLabel("Third").fill("11:30");
  await section(page).getByLabel("Second").fill("10:45");
  await section(page).getByRole("button", { name: "Remove the 10:45 am check-in" }).click();
  await section(page).getByRole("button", { name: "Add a check-in" }).click();
  await expect(section(page).getByText("There is no room between them. Move one of them first.")).toBeVisible();
});

test("repeats are off until he asks for them", async ({ page, supabase }) => {
  await page.goto("/me");
  const again = section(page).getByLabel("If I miss one");
  await expect(again).toHaveValue("0");
  await expect(section(page).getByLabel("How often")).toHaveCount(0);
  await again.selectOption("Again after 10 minutes");
  await section(page).getByLabel("How often").selectOption("Twice");
  await expect
    .poll(() => supabase.db.as(ANNA).query(settings))
    .toEqual([{ slot_times: null, repeat_minutes: 10, repeat_count: 2 }]);
  await again.selectOption("Don't remind me again");
  await expect
    .poll(() => supabase.db.as(ANNA).query(settings))
    // The count stays. It says that he chose, so nothing switches repeats on again by itself.
    .toEqual([{ slot_times: null, repeat_minutes: null, repeat_count: 2 }]);
});

test("nothing can be changed before it can be saved", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(`${baseURL}/me`);
  await expect(section(page).getByLabel("First")).toBeDisabled();
  await context.close();
});

test("opening Me asks the network for nothing", async ({ page }) => {
  await page.goto("/today");
  await started(page);
  await page.waitForLoadState("networkidle");
  const asked: string[] = [];
  page.on("request", (r) => asked.push(r.url()));
  await openMe(page);
  await expect(section(page)).toBeVisible();
  await page.waitForTimeout(300);
  expect(asked).toEqual([]);
});

test("the fields are big enough for iPhone, and fit", async ({ page }) => {
  await page.goto("/me");
  for (const field of await section(page).locator("input, select").all()) {
    expect(await field.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
    expect((await field.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
