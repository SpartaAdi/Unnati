import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { abilities } from "./coach";
import { expect, started, test } from "./test";

const TABS = ["Today", "Growth", "Me"] as const;
const isPhone = (page: Page) => page.viewportSize()!.width < 1024;
const tabButton = (page: Page, name: string) =>
  page.getByRole("navigation").getByRole("link", { name, exact: true });

test("tabs switch at once, also with a year of entries", async ({ page, supabase }) => {
  await supabase.db.as(ANNA).query(
    `insert into mood_checks (id, local_date, created_at, updated_at, side, emotion, note, source, is_private, review)
     select gen_random_uuid(), (now() - n * interval '6 hours')::date, now() - n * interval '6 hours', now() - n * interval '6 hours',
       case when n % 3 = 0 then 'good' else 'tough' end, 'Calm', 'Entry ' || n, 'check', false,
       jsonb_build_object('pattern', case when n % 3 = 0 then null else 'unheard' end, 'place', 'work', 'strength', 2, 'step', null, 'lighter', null)
     from generate_series(1, 1500) n`,
  );
  await abilities(supabase, { calm: [2, "2024-01-01"], speak_up: [2, "2024-01-01"], let_go: [1, "2024-01-01"], close: [3, "2024-01-01"], body: [1, "2024-01-01"], keep_going: [1, "2024-01-01"] });
  await supabase.db.as(ANNA).query(
    "insert into proofs (id, local_date, ability, level, mood_check_id) select gen_random_uuid(), local_date, 'calm', 1, id from mood_checks order by created_at desc limit 300",
  );
  await page.goto("/today", { waitUntil: "networkidle" });
  await started(page);
  await tabButton(page, "Growth").click();
  await expect(page.getByRole("region", { name: "My levels" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^What keeps coming up/ })).toBeVisible();
  expect((await tapTimes(page))[10]).toBeLessThan(50);
});

/** Twenty taps on the tabs, until the next picture, the quickest first. */
const tapTimes = (page: Page) =>
  page.evaluate(async () => {
    const links = [...document.querySelectorAll<HTMLElement>("nav a")].filter((a) => a.offsetParent);
    const out: number[] = [];
    for (let i = 0; i < 20; i++) {
      const start = performance.now();
      links[(i + 1) % links.length].click();
      await new Promise<void>((done) =>
        requestAnimationFrame(() => {
          const channel = new MessageChannel();
          channel.port1.onmessage = () => done();
          channel.port2.postMessage(0);
        }),
      );
      out.push(performance.now() - start);
    }
    return out.sort((a, b) => a - b);
  });

test("tabs switch at once, change the address and use no network", async ({ page }) => {
  await page.goto("/today", { waitUntil: "networkidle" });
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));

  for (const name of ["Growth", "Me", "Today"]) {
    await tabButton(page, name).click();
    await expect(page).toHaveURL(new RegExp(`/${name.toLowerCase()}$`));
    await expect(page.locator(`section[data-tab="${name.toLowerCase()}"]`)).toBeVisible();
    await expect(page.locator("section[data-tab]:visible")).toHaveCount(1);
    await expect(page.locator("section[data-tab]:visible h1")).toBeVisible();
    await expect(tabButton(page, name)).toHaveAttribute("aria-current", "page");
  }

  expect((await tapTimes(page))[10]).toBeLessThan(50);
  await page.waitForTimeout(300);
  expect(requests).toEqual([]);
});

test("Back returns to the last tab, and each tab keeps its place", async ({ page }) => {
  await page.goto("/growth", { waitUntil: "networkidle" });
  await started(page);
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await page.evaluate(() => {
    for (const s of document.querySelectorAll("section[data-tab]")) {
      const tall = document.createElement("div");
      tall.style.height = "3000px";
      s.append(tall);
    }
    window.scrollTo(0, 900);
  });
  await tabButton(page, "Me").click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/growth$/);
  await expect(page.locator('section[data-tab="growth"]')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(900);
  expect(requests).toEqual([]);
});

test("/ and /pulse open on Today", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('section[data-tab="today"]')).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/pulse");
  await expect(page.locator('section[data-tab="today"]')).toBeVisible();
  await expect(page.getByRole("dialog", { name: "What's on your mind?" })).toBeVisible();
});

test("Today is headed by the day and hour in India", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-22T09:40:00Z"));
  await page.goto("/today");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tuesday, 3 pm");
});

test("the layout fits the device", async ({ page }) => {
  await page.goto("/today");
  const dock = page.getByTestId("dock");
  const sidebar = page.getByTestId("sidebar");
  if (isPhone(page)) {
    await expect(dock).toBeVisible();
    await expect(sidebar).toBeHidden();
    for (const name of TABS) {
      const box = (await tabButton(page, name).boundingBox())!;
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    }
  } else {
    await expect(dock).toBeHidden();
    expect((await sidebar.boundingBox())!.width).toBe(240);
  }
});

test("pages scroll down only, all the way", async ({ page }) => {
  for (const path of ["/today", "/growth", "/me"]) {
    await page.goto(path);
    await started(page);
    await page.evaluate(() => {
      const section = [...document.querySelectorAll<HTMLElement>("section[data-tab]")].find((s) => s.offsetParent)!;
      const tall = document.createElement("div");
      tall.style.height = "3000px";
      const last = document.createElement("p");
      last.id = "last";
      last.textContent = "last line";
      section.append(tall, last);
    });
    const wide = await page.evaluate(() => {
      const d = document.documentElement;
      return d.scrollWidth - d.clientWidth;
    });
    expect(wide).toBeLessThanOrEqual(0);
    await page.evaluate(() => window.scrollTo(0, 1e6));
    const bottom = await page.locator("#last").evaluate((e) => e.getBoundingClientRect().bottom);
    const limit = isPhone(page)
      ? (await page.getByTestId("dock").boundingBox())!.y
      : page.viewportSize()!.height;
    expect(bottom).toBeLessThanOrEqual(limit);
  }
});

test("a dialog traps focus, closes with Escape and gives focus back", async ({ page }) => {
  await page.goto("/dev-kit");
  const opener = page.getByRole("button", { name: "Open dialog" });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Sample dialog" });
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  const box = (await dialog.boundingBox())!;
  expect(box.width).toBeLessThanOrEqual(576);
  if (isPhone(page)) expect(box.width).toBeGreaterThan(300);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await opener.click();
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();
});

test("the theme can be set by hand and is remembered", async ({ page }) => {
  await page.goto("/me");
  const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.getByRole("radio", { name: "Dark" }).check({ force: true });
  await expect.poll(bg).toBe("rgb(11, 33, 48)");
  await page.reload();
  expect(await bg()).toBe("rgb(11, 33, 48)");
  await page.getByRole("radio", { name: "Light" }).check({ force: true });
  await expect.poll(bg).toBe("rgb(255, 255, 255)");
});
