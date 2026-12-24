import type { BrowserContext, Page, Worker } from "@playwright/test";
import { reminderMessage } from "../../src/lib/reminders/message.ts";
import { DEFAULT_TIMES } from "../../src/lib/reminders/slots.ts";
import { box, plus, sheet } from "./box";
import { expect, started, test } from "./test";

// Only the full browser shows notifications, and only two sizes matter here.
test.use({ channel: "chromium", serviceWorkers: "allow" });
test.beforeEach(({}, info) => test.skip(!["iphone-light", "mac-light"].includes(info.project.name), "one iPhone and one Mac size"));

/** The part of a worker's world that these tests touch. */
interface WorkerScope {
  registration: ServiceWorkerRegistration;
  clients: { openWindow(url: string): Promise<null> };
  dispatchEvent(event: Event): boolean;
  opened?: string;
}

const CHECK = reminderMessage(0, DEFAULT_TIMES, null);
const LATER = reminderMessage(1, DEFAULT_TIMES, null);
const EVENING = reminderMessage(3, DEFAULT_TIMES, null);

/** Plays the part of Apple or Google, and of his finger. */
async function phone(page: Page, context: BrowserContext, path = "/today") {
  await context.grantPermissions(["notifications"]);
  const cdp = await context.newCDPSession(page);
  let id = "";
  cdp.on("ServiceWorker.workerRegistrationUpdated", (e) => {
    id = e.registrations.find((r: { isDeleted: boolean }) => !r.isDeleted)?.registrationId ?? id;
  });
  await cdp.send("ServiceWorker.enable");
  await page.goto(path);
  await started(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => context.serviceWorkers().length && id).toBeTruthy();
  const worker: Worker = context.serviceWorkers()[0];
  const { origin } = new URL(page.url());
  const shown = () =>
    worker.evaluate(async () => {
      const { registration } = self as unknown as WorkerScope;
      return (await registration.getNotifications()).map((n) => `${n.title}: ${n.body}`);
    });
  const stays = () =>
    worker.evaluate(async () => (await (self as unknown as WorkerScope).registration.getNotifications()).map((n) => n.requireInteraction));
  return {
    worker,
    shown,
    stays,
    async push(data: unknown) {
      const before = await shown();
      const text = typeof data === "string" ? data : JSON.stringify(data);
      await cdp.send("ServiceWorker.deliverPushMessage", { origin, registrationId: id, data: text });
      // The old one goes just before the new one comes.
      await expect
        .poll(async () => {
          const after = await shown();
          return after.length > 0 && JSON.stringify(after) !== JSON.stringify(before);
        })
        .toBe(true);
    },
    tap: () =>
      worker.evaluate(async () => {
        const here = self as unknown as WorkerScope;
        const [notification] = await here.registration.getNotifications();
        const { NotificationEvent } = self as unknown as { NotificationEvent: new (type: string, init: object) => Event };
        here.dispatchEvent(new NotificationEvent("notificationclick", { notification }));
      }),
  };
}

test("a new reminder takes the place of the old one", async ({ page, context }) => {
  const { push, shown } = await phone(page, context);
  await push(CHECK);
  expect(await shown()).toEqual(["Mood Check: How is it going so far?"]);
  await push(LATER);
  expect(await shown()).toEqual(["Mood Check: How has it been since 10?"]);
});

test("a reminder comes while no window of the app is open", async ({ page, context }) => {
  const { push, shown } = await phone(page, context);
  await page.goto("about:blank");
  await push(CHECK);
  expect(await shown()).toEqual(["Mood Check: How is it going so far?"]);
});

test("the first one goes by itself, a repeat stays until he touches it", async ({ page, context }) => {
  const { push, stays } = await phone(page, context);
  await push(CHECK);
  expect(await stays()).toEqual([false]);
  await push({ ...LATER, stay: true });
  expect(await stays()).toEqual([true]);
});

test("a tap opens the box in the open app, without loading it again", async ({ page, context }) => {
  const { push, tap, shown } = await phone(page, context, "/growth");
  await page.evaluate(() => void ((window as unknown as { same: boolean }).same = true));
  await push(CHECK);
  await tap();
  await expect(box(page)).toBeFocused();
  await expect(page).toHaveURL(/\/today$/);
  expect(await page.evaluate(() => (window as unknown as { same?: boolean }).same)).toBe(true);
  expect(await shown()).toEqual([]);
});

test("the evening one opens Today", async ({ page, context }) => {
  const { push, tap } = await phone(page, context, "/me");
  await push(EVENING);
  await tap();
  await expect(page).toHaveURL(/\/today$/);
  await expect(sheet(page)).toBeHidden();
});

test("a tap while he is writing changes nothing", async ({ page, context }) => {
  const { push, tap, shown } = await phone(page, context, "/growth");
  await plus(page).click();
  await box(page).fill("I was in the middle of");
  for (const message of [CHECK, EVENING]) {
    await push(message);
    await tap();
    await expect.poll(shown).toEqual([]);
    await expect(box(page)).toHaveValue("I was in the middle of");
    await expect(page).toHaveURL(/\/growth$/);
  }
});

test("a tap opens the app when it is closed", async ({ page, context }) => {
  const { push, tap, worker } = await phone(page, context);
  await push(CHECK);
  await worker.evaluate(() => {
    const here = self as unknown as WorkerScope;
    here.clients.openWindow = async (url) => {
      here.opened = url;
      return null;
    };
  });
  await page.goto("about:blank");
  await tap();
  await expect.poll(() => worker.evaluate(() => (self as unknown as WorkerScope).opened)).toBe("/pulse");
});

test("a tap opens the box even if the open page can't answer yet", async ({ page, context }) => {
  const { push, tap } = await phone(page, context);
  await push(CHECK);
  await page.goto("/icons/icon.svg"); // a page without the app in it, like one that is still loading
  await tap();
  await expect(box(page)).toBeVisible({ timeout: 10_000 });
  await expect(page).toHaveURL(/\/today$/);
});

test("a message it can't read still shows something calm", async ({ page, context }) => {
  const { push, shown } = await phone(page, context);
  for (const unreadable of ["not json", "null"]) {
    await push(unreadable);
    expect(await shown()).toEqual(["Unnati: "]);
    await push(CHECK);
  }
  await push({ title: "Mood Check", body: "x", open: "https://example.com/elsewhere" });
  expect(await shown()).toEqual(["Mood Check: x"]);
});

test("opening the app clears the banner", async ({ page, context }) => {
  const { push, shown } = await phone(page, context);
  await push(CHECK);
  await page.reload();
  await expect.poll(shown).toEqual([]);
  await push(LATER);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect.poll(shown).toEqual([]);
});
