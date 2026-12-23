import type { BrowserContext, Page } from "@playwright/test";
import { dayId } from "../../src/lib/store/local-store";
import { ANNA } from "../db/harness.ts";
import { ANSWERS } from "../unit/coach/ask-samples";
import { tap, title } from "./box";

type Supabase = { db: { as(user: string): { query(sql: string): Promise<unknown> } } };

/** As if he had said yes at this moment. */
export async function allow(supabase: Supabase, since = "2026-12-21T03:30:00Z") {
  const id = await dayId(ANNA, "app_settings", "only");
  await supabase.db
    .as(ANNA)
    .query(
      `insert into app_settings (id, local_date, gemini_since, gemini_answered_at) values ('${id}', '2026-12-21', '${since}', '${since}')`,
    );
}

type Body = { kind: keyof typeof ANSWERS; text?: string } & Record<string, unknown>;
type Answer = { status?: number; json?: unknown; after?: Promise<unknown> };
/** Answers for Gemini, and keeps what it was asked. */
export async function gemini(context: BrowserContext, answer: (body: Body, count: number) => Answer = () => ({})) {
  const asked: Body[] = [];
  await context.route("**/api/coach", async (route) => {
    const body = route.request().postDataJSON() as Body;
    asked.push(body);
    const { status = 200, json = ANSWERS[body.kind], after } = answer(body, asked.length);
    await after;
    await route.fulfill(status === 204 ? { status } : { status, json }).catch(() => {}); // the page may be gone
  });
  return asked;
}

export const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

/** Starts the evening. Until he has answered it, the question about Gemini comes first. */
export async function startEvening(page: Page) {
  await region(page, "Close the day").getByRole("button", { name: "Start" }).click();
  if ((await title(page).textContent()) === "Let Gemini read my words?") await tap(page, "No, keep them here");
}
