import { test as base, expect, type BrowserContext, type Page } from "@playwright/test";
import { startFakeSupabase } from "../fake-supabase/server.ts";

type FakeSupabase = Awaited<ReturnType<typeof startFakeSupabase>>;
/** The address built into the app by `npm run build:e2e`. Each worker answers it with its own server. */
const BUILT_IN = "http://127.0.0.1:54329";

async function connect(context: BrowserContext, supabase: FakeSupabase) {
  context.on("page", patient);
  await context.route(`${BUILT_IN}/**`, (route) =>
    route.continue({ url: route.request().url().replace(BUILT_IN, supabase.url) }),
  );
  // No AI is connected, unless a test plays one.
  await context.route("**/api/coach", (route) => route.fulfill({ status: 204 }).catch(() => {}));
}

/**
 * A person is never quick enough to tap between the first picture and the moment React answers. A test is, and the
 * tap is lost. So every load waits for that, unless the test asks for an earlier moment itself.
 */
function patient(page: Page) {
  const [goto, reload] = [page.goto.bind(page), page.reload.bind(page)];
  const early = (options?: { waitUntil?: string }) => /commit|domcontentloaded/.test(options?.waitUntil ?? "");
  page.goto = async (url, options) => {
    const response = await goto(url, options);
    if (!early(options)) await answers(page);
    return response;
  };
  page.reload = async (options) => {
    const response = await reload(options);
    if (!early(options)) await answers(page);
    return response;
  };
}
/** Some tests break the start on purpose. They go on after a moment. */
const answers = (page: Page) =>
  page
    .waitForFunction(
      () => {
        const alive = (el: Element | null) => !!el && Object.keys(el).some((k) => k.startsWith("__reactProps"));
        const place = document.querySelector("section[data-tab]");
        return place ? alive(place) && !!place.closest("main[data-ready]") : [...document.querySelectorAll("body *")].some(alive);
      },
      undefined,
      { timeout: 3_000 },
    )
    .catch(() => {});

/** What the browser logs by itself when a request fails. For tests that make requests fail. */
export const FAILED_REQUEST = /Failed to load resource/;

/** Every test starts signed in, with an empty account, and fails on a console error or an uncaught page error. */
export const test = base.extend<
  { signedIn: boolean; expectedErrors: RegExp[]; watchErrors: void; otherDevice(): Promise<Page> },
  { supabase: FakeSupabase }
>({
  supabase: [
    async ({}, provide) => {
      const supabase = await startFakeSupabase(0);
      await provide(supabase);
      await supabase.close();
    },
    { scope: "worker" },
  ],
  signedIn: [true, { option: true }],
  storageState: async ({ supabase, signedIn, baseURL }, provide) => {
    await fetch(`${supabase.url}/__test/reset`, { method: "POST" });
    const session = supabase.session("anna@example.com");
    const localStorage = [
      { name: "unnati:session", value: JSON.stringify(session) },
      { name: "unnati:user", value: session.user.id },
    ];
    await provide({ cookies: [], origins: signedIn ? [{ origin: baseURL!, localStorage }] : [] });
  },
  context: async ({ context, supabase }, provide) => {
    await connect(context, supabase);
    await provide(context);
  },
  /** A second browser signed in to the same account. */
  otherDevice: async (
    { browser, supabase, storageState, contextOptions, viewport, isMobile, hasTouch },
    provide,
  ) => {
    const opened: BrowserContext[] = [];
    await provide(async () => {
      const context = await browser.newContext({
        ...contextOptions,
        viewport,
        isMobile,
        hasTouch,
        storageState,
        serviceWorkers: "block",
      });
      opened.push(context);
      await connect(context, supabase);
      return context.newPage();
    });
    for (const context of opened) await context.close();
  },
  expectedErrors: [[], { option: true }],
  watchErrors: [
    async ({ page, expectedErrors }, provide) => {
      const errors: string[] = [];
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      page.on("pageerror", (e) => errors.push(e.message));
      await provide();
      expect(errors.filter((e) => !expectedErrors.some((x) => x.test(e)))).toEqual([]);
    },
    { auto: true },
  ],
});

/** Wait until React has taken over the page and his entries are there. A person is never this quick, a test is. */
export async function started(page: Page) {
  await page.waitForFunction(() => {
    const el = document.querySelector("main[data-ready] section[data-tab]");
    return !!el && Object.keys(el).some((k) => k.startsWith("__reactProps"));
  });
}

export { expect };
