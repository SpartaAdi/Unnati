import { createECDH, randomBytes } from "node:crypto";
import type { Page } from "@playwright/test";
import { TABLES } from "../../src/lib/records";
import { ANNA, SERVICE } from "../db/harness.ts";
import { comeBack } from "./box";
import { expect, FAILED_REQUEST, started, test } from "./test";

test.use({ serviceWorkers: "allow" });

const section = (page: Page) => page.getByRole("region", { name: "Reminders" });
const turnOnButton = (page: Page) => section(page).getByRole("button", { name: "Remind me on this device" });
const on = (page: Page) => section(page).getByText("On for this device.");
const PHONE = "https://web.push.apple.com/one";
const MOVED = "https://web.push.apple.com/two";

const keys = createECDH("prime256v1");
keys.generateKeys();
const p256dh = keys.getPublicKey().toString("base64url");
const auth = randomBytes(16).toString("base64url");

type Permission = "default" | "granted" | "denied";
/** The parts of a phone that a test browser doesn't have: asking for permission, and an address for pushes. */
const pretend = (page: Page, { answer = "granted" as Permission, permission = "default" as Permission } = {}) =>
  page.addInitScript(
    (given) => {
      const saved = (key: string, value?: string | null) => {
        if (value === null) localStorage.removeItem(`phone:${key}`);
        else if (value !== undefined) localStorage.setItem(`phone:${key}`, value);
        return localStorage.getItem(`phone:${key}`);
      };
      const subscription = (endpoint: string) => ({
        endpoint,
        options: { applicationServerKey: Uint8Array.from(atob(saved("key")!), (c) => c.charCodeAt(0)).buffer },
        toJSON: () => ({ endpoint, keys: { p256dh: given.p256dh, auth: given.auth } }),
        unsubscribe: async () => {
          saved("endpoint", null);
          return true;
        },
      });
      Object.defineProperty(Notification, "permission", { get: () => saved("permission") ?? given.permission });
      Notification.requestPermission = async () => saved("permission", given.answer) as NotificationPermission;
      PushManager.prototype.getSubscription = async () => {
        const endpoint = saved("endpoint");
        return (endpoint ? subscription(endpoint) : null) as unknown as PushSubscription;
      };
      PushManager.prototype.subscribe = async (options) => {
        const key = btoa(String.fromCharCode(...new Uint8Array(options!.applicationServerKey as ArrayBuffer)));
        // A phone refuses a second key until the first subscription is gone.
        if (saved("endpoint") && saved("key") !== key) throw new DOMException("Another key", "InvalidStateError");
        saved("key", key);
        saved("endpoint", saved("next") ?? given.endpoint);
        return subscription(saved("endpoint")!) as unknown as PushSubscription;
      };
    },
    { answer, permission, p256dh, auth, endpoint: PHONE },
  );

test.beforeEach(async ({ supabase }) => {
  // The timer has run once, as it will have on the real project: the keys exist.
  const [{ r }] = await supabase.db.as(SERVICE).query<{ r: { call: string } }>("select public.reminder_keys(null, null) as r");
  await fetch(`${supabase.url}/functions/v1/remind`, { method: "POST", headers: { "x-call-key": r.call }, body: "{}" });
});
type Supabase = { db: { as(user: string): { query<R>(sql: string): Promise<R[]> } } };
const devices = async ({ db }: Supabase) =>
  (await db.as(SERVICE).query<{ r: { user_id: string; devices: { endpoint: string }[] }[] }>("select public.reminder_facts() as r"))[0].r;

test("switching on saves the device, sends one to look at, and stays on", async ({ page, supabase }) => {
  await pretend(page);
  await page.goto("/me");
  await expect(on(page)).toHaveCount(0);
  await turnOnButton(page).click();
  await expect(on(page)).toBeVisible();
  await expect.poll(() => supabase.pushes).toEqual([PHONE]);
  expect(await devices(supabase)).toMatchObject([{ user_id: ANNA, devices: [{ endpoint: PHONE }] }]);
  await page.reload();
  await expect(on(page)).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(supabase.pushes).toEqual([PHONE]); // opening the app sends nothing
  await section(page).getByRole("button", { name: "Send one now" }).click();
  await expect(section(page).getByText("Sent.")).toBeVisible();
  expect(supabase.pushes).toEqual([PHONE, PHONE]);
});

const repeats = (supabase: { db: { as(user: string): { query(sql: string): Promise<unknown[]> } } }) =>
  supabase.db.as(ANNA).query("select repeat_minutes, repeat_count from app_settings");

test("switching on also switches repeats on, where he can see and change them", async ({ page, supabase }) => {
  await pretend(page);
  await page.goto("/me");
  await turnOnButton(page).click();
  await expect(section(page).getByLabel("If I miss one")).toHaveValue("10");
  await expect(section(page).getByLabel("How often")).toHaveValue("2");
  await expect.poll(() => repeats(supabase)).toEqual([{ repeat_minutes: 10, repeat_count: 2 }]);
});

test("repeats that he switched off stay off", async ({ page, supabase, otherDevice }) => {
  const other = await otherDevice();
  await other.goto("/me");
  await section(other).getByLabel("If I miss one").selectOption("Again after 5 minutes");
  await section(other).getByLabel("If I miss one").selectOption("Don't remind me again");
  await expect.poll(() => repeats(supabase)).toEqual([{ repeat_minutes: null, repeat_count: 1 }]);
  await pretend(page);
  await page.goto("/me");
  await turnOnButton(page).click();
  await expect(section(page).getByText("Sent.")).toBeVisible();
  await expect(section(page).getByLabel("If I miss one")).toHaveValue("0");
  await page.waitForLoadState("networkidle");
  expect(await repeats(supabase)).toEqual([{ repeat_minutes: null, repeat_count: 1 }]);
});

const as = (page: Page, userAgent: string) =>
  page.addInitScript((userAgent) => Object.defineProperty(navigator, "userAgent", { get: () => userAgent }), userAgent);
const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36";
const SAFARI = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";

test("Chrome on a Mac says that it has to be open, and what works without it", async ({ page }, info) => {
  test.skip(info.project.name.startsWith("iphone"), "a Mac has no touch screen");
  await pretend(page);
  await as(page, CHROME);
  await page.goto("/me");
  const hint = section(page).getByText(/Add to Dock/);
  await expect(hint).toHaveCount(0);
  await turnOnButton(page).click();
  await expect(hint).toBeVisible();
});

test("Safari on a Mac needs no such hint", async ({ page }) => {
  await pretend(page);
  await as(page, SAFARI);
  await page.goto("/me");
  await turnOnButton(page).click();
  await expect(on(page)).toBeVisible();
  await expect(section(page).getByText(/Add to Dock/)).toHaveCount(0);
});

test("one test message at a time, however often he presses", async ({ page, supabase }) => {
  await pretend(page);
  await page.goto("/me");
  await turnOnButton(page).click();
  await expect(section(page).getByText("Sent.")).toBeVisible();
  let answer = () => {};
  const wait = new Promise<void>((done) => (answer = done));
  await page.route("**/functions/v1/**", async (route) => {
    await wait;
    await route.fallback();
  });
  await section(page).getByRole("button", { name: "Send one now" }).click();
  const busy = section(page).getByRole("button", { name: "Sending…" });
  await expect(busy).toBeDisabled();
  await busy.click({ force: true });
  answer();
  await expect(section(page).getByText("Sent.")).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(supabase.pushes).toEqual([PHONE, PHONE]);
});

test("turning off removes the device", async ({ page, supabase }) => {
  await pretend(page);
  await page.goto("/me");
  await turnOnButton(page).click();
  await section(page).getByRole("button", { name: "Turn off" }).click();
  await expect(turnOnButton(page)).toBeVisible();
  await expect.poll(() => devices(supabase)).toEqual([]);
  await page.reload();
  await expect(turnOnButton(page)).toBeEnabled();
});

test("signing out removes the device", async ({ page, supabase }) => {
  await pretend(page);
  await page.goto("/me");
  await turnOnButton(page).click();
  await expect(on(page)).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByLabel("Password")).toBeVisible();
  expect(await devices(supabase)).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem("phone:endpoint"))).toBeNull();
});

test("a new address is saved the next time the app opens", async ({ page, supabase }) => {
  await pretend(page);
  await page.goto("/me");
  await turnOnButton(page).click();
  await expect(on(page)).toBeVisible();
  await page.evaluate((next) => {
    localStorage.setItem("phone:next", next);
    localStorage.removeItem("phone:endpoint");
  }, MOVED);
  await page.goto("/today");
  await expect.poll(async () => (await devices(supabase))[0].devices.map((d) => d.endpoint)).toEqual([MOVED]);
  await page.goto("/me");
  await expect(on(page)).toBeVisible();
});

test.describe("when Apple or Google has dropped the address", () => {
  test.use({ expectedErrors: [FAILED_REQUEST] });
  const dropped = async (page: Page, supabase: Supabase) => {
    // When the first sync ends, the app looks after the address once. Here that has to be over before the address is dropped.
    const synced = Promise.all(TABLES.map((table) => page.waitForResponse((r) => r.url().includes(`/rest/v1/${table}?`))));
    await page.goto("/me");
    await synced;
    await page.evaluate(() => new Promise((done) => setTimeout(done, 300)));
    await turnOnButton(page).click();
    await expect(section(page).getByText("Sent.")).toBeVisible();
    await supabase.db.as(SERVICE).query(`select public.forget_device('${PHONE}')`);
    await page.evaluate((next) => localStorage.setItem("phone:next", next), MOVED);
  };
  const saved = (supabase: Supabase) => async () => (await devices(supabase))[0]?.devices.map((d) => d.endpoint);

  test("sending one gets a new address, and arrives", async ({ page, supabase }) => {
    await pretend(page);
    await dropped(page, supabase);
    await section(page).getByRole("button", { name: "Send one now" }).click();
    await expect.poll(() => supabase.pushes).toEqual([PHONE, MOVED]);
    await expect(section(page).getByText("Sent.")).toBeVisible();
    await expect(on(page)).toBeVisible();
    expect(await saved(supabase)()).toEqual([MOVED]);
  });
  test("opening the app gets a new address", async ({ page, supabase }) => {
    await pretend(page);
    await dropped(page, supabase);
    await page.goto("/today");
    await expect.poll(saved(supabase)).toEqual([MOVED]);
    await page.goto("/me");
    await expect(on(page)).toBeVisible();
  });
  test("so does coming back to it hours later", async ({ page, supabase }) => {
    await page.clock.install();
    await pretend(page);
    await dropped(page, supabase);
    await comeBack(page);
    await page.waitForTimeout(300);
    expect(await saved(supabase)()).toBeUndefined(); // not on every return
    await page.clock.fastForward("07:00:00");
    await comeBack(page);
    await expect.poll(saved(supabase)).toEqual([MOVED]);
  });
});

test("a subscription from the first version doesn't get in the way", async ({ page, supabase }) => {
  await pretend(page);
  await page.addInitScript(() => {
    if (localStorage.getItem("phone:key")) return;
    localStorage.setItem("phone:key", btoa("another key"));
    localStorage.setItem("phone:endpoint", "https://web.push.apple.com/first-version");
  });
  await page.goto("/me");
  await turnOnButton(page).click();
  await expect(on(page)).toBeVisible();
  expect((await devices(supabase))[0].devices.map((d) => d.endpoint)).toEqual([PHONE]);
});

test.describe("without a connection", () => {
  test.use({ expectedErrors: [FAILED_REQUEST] });
  test("it stays off and says so", async ({ page, supabase }) => {
    await pretend(page);
    await page.goto("/me");
    await started(page);
    await expect(turnOnButton(page)).toBeEnabled();
    supabase.setMode("down");
    await turnOnButton(page).click();
    await expect(section(page).getByText("Couldn't switch it on. Check your connection and try again.")).toBeVisible();
    await expect(on(page)).toHaveCount(0);
    supabase.setMode("ok");
    await turnOnButton(page).click();
    await expect(on(page)).toBeVisible();
    await expect(section(page).getByText("Couldn't switch it on.")).toHaveCount(0);
  });
});

test("if he says no, it says where to change that, and notices when he has", async ({ page }) => {
  await pretend(page, { answer: "denied" });
  await page.goto("/me");
  await turnOnButton(page).click();
  await expect(section(page).getByText("Notifications are blocked. Allow Unnati in your device's notification settings.")).toBeVisible();
  await expect(turnOnButton(page)).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem("phone:permission", "granted"));
  await comeBack(page);
  await expect(turnOnButton(page)).toBeVisible();
});

test("on iPhone it explains the Home Screen first", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "userAgent", { get: () => "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X)" });
    delete (window as { PushManager?: unknown }).PushManager;
  });
  await page.goto("/me");
  await expect(section(page)).toContainText(
    "On iPhone, first add Unnati to your Home Screen: tap Share, then Add to Home Screen. Open it from there and come back here.",
  );
  await expect(turnOnButton(page)).toHaveCount(0);
});

test("a browser that can't do it says so", async ({ page }) => {
  await page.addInitScript(() => delete (window as { PushManager?: unknown }).PushManager);
  await page.goto("/me");
  await expect(section(page).getByText("This browser can't show reminders.")).toBeVisible();
});
