import { createServer, request } from "node:http";
import type { AddressInfo } from "node:net";
import type { Page } from "@playwright/test";
import { expect, FAILED_REQUEST, test as base } from "./test";

/** Stands between the browser and the app, so the connection can fail and new versions can appear. */
interface Line {
  url: string;
  down: boolean;
  wait: number;
  build: number;
}
const test = base.extend<{ line: Line }>({
  line: async ({}, provide) => {
    const line: Line = { url: "", down: false, wait: 0, build: 1 };
    const server = createServer((req, res) => {
      if (line.down) return void req.socket.destroy();
      setTimeout(() => {
        const headers = { ...req.headers, "accept-encoding": "identity" };
        const up = request({ port: Number(process.env.E2E_PORT ?? 3100), path: req.url, method: req.method, headers }, (answer) => {
          const html = String(answer.headers["content-type"]).startsWith("text/html");
          const kept = { ...answer.headers };
          if (html) delete kept["content-length"];
          res.writeHead(answer.statusCode!, kept);
          answer.pipe(res, { end: !html });
          if (html) answer.on("end", () => res.end(`<!--build ${line.build}-->`));
        });
        up.on("error", () => res.destroy());
        req.pipe(up);
      }, line.wait);
    });
    await new Promise<void>((ready) => server.listen(0, ready));
    line.url = `http://localhost:${(server.address() as AddressInfo).port}`;
    await provide(line);
    server.closeAllConnections();
    server.close();
  },
  baseURL: async ({ line }, provide) => provide(line.url),
});
test.use({ serviceWorkers: "allow", expectedErrors: [FAILED_REQUEST] });

const buildShown = (page: Page) =>
  page.evaluate(() => {
    const walk = document.createTreeWalker(document, NodeFilter.SHOW_COMMENT);
    while (walk.nextNode()) {
      const found = /^build (\d+)$/.exec(walk.currentNode.nodeValue ?? "");
      if (found) return Number(found[1]);
    }
  });
const cacheNames = (page: Page) => page.evaluate(() => caches.keys());
const builds = async (page: Page) => (await cacheNames(page)).filter((n) => n.startsWith("unnati-v2-"));
/** Waits until the newest version is complete on the device. */
const ready = (page: Page, build = 1) =>
  expect
    .poll(() =>
      page.evaluate(async (mark) => {
        const names = await caches.keys();
        if (!names.length) return false;
        const page = await (await caches.open(names[names.length - 1])).match("/pulse");
        return !!page && (await page.text()).endsWith(mark);
      }, `<!--build ${build}-->`),
    )
    .toBe(true);

async function looksRight(page: Page) {
  await expect(page.locator("section[data-tab]:visible h1")).toHaveText(/day/);
  await expect(page.getByRole("button", { name: "Write", exact: true }).filter({ visible: true })).toBeVisible();
  const styled = await page.getByTestId("skyline").evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(styled).not.toBe("rgba(0, 0, 0, 0)");
}
const firstPaint = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((done) =>
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) if (e.name === "first-contentful-paint") done(e.startTime);
        }).observe({ type: "paint", buffered: true }),
      ),
  );

test("opens every address offline after one visit", async ({ page, line }) => {
  await page.goto("/me");
  await ready(page);
  line.down = true;
  for (const path of ["/pulse", "/today", "/"]) {
    await page.goto(path);
    await looksRight(page);
  }
  await page.goto("/growth");
  await expect(page.locator('section[data-tab="growth"]')).toBeVisible();
});

test("paints /pulse within 300 ms, offline or with a very slow server", async ({ page, line }) => {
  await page.goto("/today");
  await ready(page);
  await page.goto("/pulse"); // the worker is awake, as after a tap on a notification
  line.down = true;
  await page.goto("/pulse");
  expect(await firstPaint(page)).toBeLessThan(300);
  line.down = false;
  line.wait = 5000;
  await page.goto("/pulse", { waitUntil: "commit" });
  expect(await firstPaint(page)).toBeLessThan(300);
  await looksRight(page);
});

test("uses a new version on the next load, and keeps the last two", async ({ page, line }) => {
  await page.goto("/today");
  await ready(page);
  for (const build of [2, 3]) {
    line.build = build;
    await page.goto("/today");
    await ready(page, build);
  }
  expect(await buildShown(page)).toBe(3);
  await expect.poll(() => builds(page)).toHaveLength(2);
  line.down = true;
  await page.goto("/me");
  expect(await buildShown(page)).toBe(3);
});

test("learns about a new version even when the saved copy answered first", async ({ page, line }) => {
  await page.goto("/today");
  await ready(page);
  line.build = 2;
  line.wait = 400;
  await page.goto("/today");
  expect(await buildShown(page)).toBe(1);
  line.wait = 0;
  await ready(page, 2);
});

test("the old app's addresses open the new places", async ({ page }) => {
  const doors = { blueprint: "growth", trends: "growth", "me/reminders": "me", calm: "today", login: "today", onboarding: "today", tour: "today" };
  for (const [old, now] of Object.entries(doors)) {
    await page.goto(`/${old}`);
    await expect(page, old).toHaveURL(new RegExp(`/${now}$`));
    await expect(page.locator(`section[data-tab="${now}"] h1`)).toBeVisible();
  }
});

test("clears what the old app left, and never keeps private or outside data", async ({ page, line }) => {
  await page.goto("/icons/icon.svg");
  await page.evaluate(async () => {
    await (await caches.open("unnati-shell-v6")).put("/old", new Response("old"));
  });
  await page.goto("/today");
  await ready(page);
  await expect.poll(() => cacheNames(page)).not.toContain("unnati-shell-v6");
  await page.goto("/today");
  await page.evaluate(() => fetch("/api/anything"));
  const urls = await page.evaluate(async () => {
    const all: string[] = [];
    for (const name of await caches.keys()) {
      for (const r of await (await caches.open(name)).keys()) all.push(r.url);
    }
    return all;
  });
  expect(urls.length).toBeGreaterThan(6);
  const own = new RegExp(`^${line.url}(/(today|growth|me|pulse)?$|/_next/static/)`);
  expect(urls.filter((u) => !own.test(u))).toEqual([]);
});
