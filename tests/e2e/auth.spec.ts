import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { PASSWORD } from "../fake-supabase/server.ts";
import { expect, FAILED_REQUEST, started, test } from "./test";

test.use({ expectedErrors: [FAILED_REQUEST] });

const today = (page: Page) => page.locator('section[data-tab="today"]');
const tab = (page: Page, name: string) =>
  page.getByRole("navigation").getByRole("link", { name, exact: true });
const line = (page: Page) => page.getByTestId("sync-line").filter({ visible: true });
const databases = (page: Page) =>
  page.evaluate(async () =>
    (await indexedDB.databases()).map((d) => d.name).filter((n) => n?.startsWith("unnati")),
  );
const setTimeZone = async (page: Page, zone: string) => {
  await tab(page, "Me").click();
  await page.getByLabel("Time zone").selectOption(zone);
};

async function signIn(page: Page, password = PASSWORD) {
  await page.getByLabel("Email").fill("anna@example.com");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

test.describe("first visit", () => {
  test.use({ signedIn: false });

  test("asks to sign in, explains a wrong password, and stays signed in", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Unnati" })).toBeVisible();
    await expect(page.locator("section[data-tab]")).toHaveCount(0);
    await expect(page.getByText(/sign up|create|register/i)).toHaveCount(0);
    for (const label of ["Email", "Password"]) {
      const size = await page.getByLabel(label).evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
      expect(size).toBeGreaterThanOrEqual(16);
    }
    await signIn(page, "wrong");
    await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveText(
      "That email or password isn't right.",
    );
    await signIn(page);
    await expect(today(page)).toBeVisible();
    await page.reload();
    await expect(today(page)).toBeVisible();
    await expect(page.getByLabel("Password")).toHaveCount(0);
  });

  test("says when the server can't be reached", async ({ page, supabase }) => {
    await page.goto("/");
    await expect(page.getByLabel("Email")).toBeVisible();
    supabase.setMode("down");
    await signIn(page);
    await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveText(
      "Can't reach the server. Check your connection and try again.",
    );
  });

  test("offers no form when the browser can't save", async ({ page }) => {
    await page.addInitScript(() => {
      IDBFactory.prototype.open = () => {
        throw new DOMException("denied", "SecurityError");
      };
    });
    await page.goto("/");
    await expect(
      page.getByText("This browser can't save your entries. Turn off private browsing and try again."),
    ).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveCount(0);
  });
});

test("opens with saved entries while the server is down", async ({ page, supabase }) => {
  await page.goto("/me");
  await setTimeZone(page, "Asia/Singapore");
  await expect
    .poll(() => supabase.db.as(ANNA).query("select time_zone from app_settings"))
    .toEqual([{ time_zone: "Asia/Singapore" }]);
  supabase.setMode("down");
  await page.reload();
  await expect(page.getByLabel("Time zone")).toHaveValue("Asia/Singapore");
  await expect(line(page)).toHaveText("Offline. Entries are saved on this device.");
});

test("stays usable when the session ends, and sends everything after signing in", async ({
  page,
  supabase,
}) => {
  supabase.setMode("expired");
  await page.goto("/me");
  await expect(line(page)).toHaveText("Sign in to sync");
  await setTimeZone(page, "Asia/Dubai");
  await page.waitForTimeout(700);
  expect(await supabase.db.as(ANNA).query("select 1 from app_settings")).toEqual([]);
  await line(page).getByRole("button").click();
  await signIn(page);
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(line(page)).toHaveCount(0);
  await expect(page.getByLabel("Time zone")).toHaveValue("Asia/Dubai");
  expect(await supabase.db.as(ANNA).query("select time_zone from app_settings")).toEqual([
    { time_zone: "Asia/Dubai" },
  ]);
});

test("signing out clears this device", async ({ page }) => {
  await page.goto("/me");
  await expect.poll(() => databases(page)).toHaveLength(1);
  // What this app and the old one keep outside the database.
  await page.goto("/today");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("unnati:levels-seen"))).toBe("{}");
  await page.goto("/me");
  await page.evaluate(() => localStorage.setItem("unnati_app_data_v1", "his words from the old app"));
  await page.locator("section[data-tab]:visible").getByRole("button", { name: "Cover this page" }).click();
  await page.locator("section[data-tab]:visible").getByRole("button", { name: "Show", exact: true }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByLabel("Email")).toBeVisible();
  expect(await databases(page)).toEqual([]);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("unnati")))).toEqual(
    [],
  );
  await page.reload();
  await expect(page.getByLabel("Email")).toBeVisible();
});

test("asks before signing out with unsent entries", async ({ page, supabase }) => {
  await page.goto("/me");
  await expect.poll(() => databases(page)).toHaveLength(1);
  supabase.setMode("down");
  await setTimeZone(page, "Asia/Singapore");
  await page.getByRole("button", { name: "Sign out" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("1 entry hasn't synced. Sign out and lose it?");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByLabel("Time zone")).toHaveValue("Asia/Singapore");
  await page.getByRole("button", { name: "Sign out" }).click();
  await dialog.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByLabel("Email")).toBeVisible();
  expect(await databases(page)).toEqual([]);
});

test("asks before signing out with unsaved text, and in every tab nothing is left", async ({
  page,
  context,
}) => {
  await page.goto("/today");
  await page.getByRole("button", { name: "Write", exact: true }).filter({ visible: true }).click();
  await page.getByRole("dialog").getByRole("textbox").fill("half a thought");
  const other = await context.newPage();
  await other.goto("/me");
  await started(other);
  await other.getByRole("button", { name: "Sign out" }).click();
  const dialog = other.getByRole("dialog");
  await expect(dialog).toContainText("You have unsaved text. Sign out and lose it?");
  await dialog.getByRole("button", { name: "Sign out" }).click();
  await expect(other.getByLabel("Email")).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();
  expect(await other.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("unnati")))).toEqual(
    [],
  );
});

test("still lets you sign out when the server never answers", async ({ page, supabase }) => {
  await page.goto("/me");
  await expect.poll(() => databases(page)).toHaveLength(1);
  supabase.setMode("hang");
  await setTimeZone(page, "Asia/Singapore");
  await page.getByRole("button", { name: "Sign out" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("1 entry hasn't synced", { timeout: 7000 });
  await dialog.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByLabel("Email")).toBeVisible({ timeout: 7000 });
});

test("starts cleanly when the device knows other time zones than the build machine", async ({ page }) => {
  await page.addInitScript(() => {
    const real = Intl.supportedValuesOf;
    Intl.supportedValuesOf = (key) => real(key).filter((z) => z !== "Africa/Abidjan" && z !== "Asia/Tokyo");
  });
  await page.goto("/me"); // fails on any console error
  await started(page);
  await expect(page.getByLabel("Time zone").locator("option")).not.toHaveCount(1);
});

test("entries left behind by a tab that was just opening are cleared", async ({ page }) => {
  await page.goto("/today");
  await started(page);
  await page.evaluate(() => localStorage.removeItem("unnati:user")); // signed out elsewhere, a moment too early
  await page.reload();
  await expect(page.getByLabel("Email")).toBeVisible();
  expect(await databases(page)).toEqual([]);
});

test("signing out in one tab signs out the other", async ({ page, context }) => {
  await page.goto("/me");
  const other = await context.newPage();
  await other.goto("/today");
  await expect(today(other)).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(other.getByLabel("Email")).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect.poll(() => databases(page)).toEqual([]);
});
