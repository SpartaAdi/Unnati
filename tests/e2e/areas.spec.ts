import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { look, row, sheet, tap, title } from "./box";
import { allLevels, plan, region, type Supabase, wrote } from "./coach";
import { expect, started, test } from "./test";

// The plan in coach.ts runs from 14 December to 12 January, in Career. 27 December is a Sunday.
async function open(page: Page, day: string, time = "08:00") {
  await page.clock.install({ time: new Date(`${day}T${time}:00+05:30`) });
  await page.goto("/growth");
  await started(page);
}
/** The page with the table. */
const mine = (page: Page) => page.getByRole("dialog", { name: "My four areas" });
const line = (page: Page, name: string) => mine(page).getByRole("row", { name: new RegExp(`^${name}`) });
const cells = (page: Page, name: string) => line(page, name).getByRole("cell");
const again = (page: Page) => page.getByRole("button", { name: "Score the four areas" }).filter({ visible: true });
const sql = (supabase: Supabase, query: string, params?: unknown[]) => supabase.db.as(ANNA).query(query, params);
const saved = (supabase: Supabase) => sql(supabase, "select pillar_scores s from profiles where pillar_scores is not null order by created_at");
const scored = (supabase: Supabase, day: string, scores: object) =>
  sql(supabase, "insert into profiles (id, local_date, created_at, pillar_scores) values (gen_random_uuid(), $1, $2, $3)", [
    day,
    `${day}T03:00:00Z`,
    JSON.stringify({ health: 5, relationships: 4, career: 3, money: 7, ...scores }),
  ]);

test("scores the areas on a quiet Monday, with one fact for the area of the plan", async ({ page, supabase }) => {
  await scored(supabase, "2026-12-14", {});
  await plan(supabase);
  await open(page, "2026-12-28");
  await expect(row(page, "My four areas")).toContainText("Health 5, Relationships 4, Career 3, Money 7");
  await look(page, "My four areas");
  await expect(cells(page, "Career")).toHaveText(["3"]);
  await expect(mine(page)).toContainText("Scored on Monday 14 December");
  await expect(mine(page)).not.toContainText("Same");
  await again(page).click();
  await expect(sheet(page)).toContainText("How is life now?");
  await expect(sheet(page).getByRole("group")).toHaveCount(1);
  await sheet(page).getByRole("slider", { name: "Career" }).fill("5");
  await sheet(page).getByRole("slider", { name: "Money" }).fill("6");
  await sheet(page).getByRole("group", { name: "On how many of the last 7 days did you speak up?" }).getByText("3", { exact: true }).click();
  await tap(page, "Save");
  await expect(cells(page, "Career")).toHaveText(["3", "5", "Up 2"]);
  await expect(cells(page, "Days I spoke up")).toHaveText(["–", "3", ""]);
  await expect(cells(page, "Money")).toHaveText(["7", "6", "Down 1"]);
  await expect(cells(page, "Health")).toHaveText(["5", "5", "Same"]);
  await expect(mine(page)).toContainText("From Monday 14 December to Monday 28 December");
  await expect(mine(page).getByRole("columnheader")).toHaveText(["Area", "Monday 14 December", "Monday 28 December", "Change"]);
  await expect(mine(page)).not.toContainText("Days I exercised");
  await expect(again(page)).toHaveCount(0);
  await expect
    .poll(async () => (await saved(supabase)).at(-1))
    .toEqual({ s: { health: 5, relationships: 4, career: 5, money: 6, days: { career: 3 } } });
});

test("the fact can be left out, and a slip changed on the same day only", async ({ page, supabase }) => {
  await scored(supabase, "2026-12-14", {});
  await plan(supabase);
  await open(page, "2026-12-28");
  await look(page, "My four areas");
  const change = mine(page).getByRole("button", { name: "Change" });
  await expect(change).toHaveCount(0);
  await again(page).click();
  await sheet(page).getByRole("slider", { name: "Health" }).fill("1");
  await tap(page, "Save");
  await expect(cells(page, "Health")).toHaveText(["5", "1", "Down 4"]);
  await expect(mine(page)).not.toContainText("Days I");
  await change.click();
  await expect(sheet(page).getByRole("slider", { name: "Health" })).toHaveValue("1");
  // Escape closes only the dialog in front.
  await page.keyboard.press("Escape");
  await expect(cells(page, "Health")).toHaveText(["5", "1", "Down 4"]);
  await change.click();
  await sheet(page).getByRole("slider", { name: "Health" }).fill("6");
  await sheet(page).getByText("0", { exact: true }).last().click();
  await tap(page, "Save");
  await expect(cells(page, "Health")).toHaveText(["5", "6", "Up 1"]);
  await expect(cells(page, "Days I spoke up")).toHaveText(["–", "0", ""]);
  await expect
    .poll(() => saved(supabase))
    .toEqual([
      { s: { health: 5, relationships: 4, career: 3, money: 7 } },
      { s: { health: 6, relationships: 4, career: 3, money: 7, days: { career: 0 } } },
    ]);
  await change.click();
  await expect(sheet(page).getByRole("radio", { name: "0", exact: true })).toBeChecked();
  await sheet(page).getByText("Leave out", { exact: true }).click();
  await tap(page, "Save");
  await expect(mine(page)).not.toContainText("Days I");
  await expect(cells(page, "Health")).toHaveText(["5", "6", "Up 1"]);
});

test("at the end of the plan one button asks, and the fact outlives the next plan", async ({ page, supabase }) => {
  await scored(supabase, "2026-12-14", {});
  await plan(supabase);
  await open(page, "2027-01-13");
  const card = region(page, "My 30 days");
  await expect(again(page)).toHaveCount(1);
  await card.getByRole("button", { name: "Score the four areas" }).click();
  await sheet(page).getByText("6", { exact: true }).last().click();
  await tap(page, "Save");
  await expect(sheet(page)).toHaveCount(0);
  await card.getByRole("button", { name: "Plan the next 30 days" }).click();
  await tap(page, "Later"); // the twenty statements
  await expect(title(page)).toHaveText("How is life now?");
  await sheet(page).getByRole("slider", { name: "Money" }).fill("8");
  await tap(page, "Next");
  await expect(title(page)).toHaveText("What stays with you most?");
  await tap(page, "Not heard");
  await tap(page, "Next");
  await expect(title(page)).toHaveText("Where you stand");
  await allLevels(page);
  await tap(page, "Next");
  await tap(page, "Start my 30 days");
  await expect(sheet(page)).toHaveCount(0);
  await look(page, "My four areas");
  await expect(cells(page, "Money")).toHaveText(["7", "8", "Up 1"]);
  await expect(cells(page, "Days I spoke up")).toHaveText(["–", "6", ""]);
  await expect
    .poll(async () => (await saved(supabase)).slice(1))
    .toEqual([
      { s: { health: 5, relationships: 4, career: 3, money: 7, days: { career: 6 } } },
      { s: { health: 5, relationships: 4, career: 3, money: 8 } }, // a fact belongs to its own week, so none in here
    ]);
});

test("a setup left halfway goes on from the scores he gave since", async ({ page, supabase }) => {
  await scored(supabase, "2026-12-14", {});
  await open(page, "2026-12-28");
  const setUp = page.getByRole("button", { name: "Set up my 30 days" });
  // His scores are on this device now. Without them the setup begins from others, and has to ask again.
  await expect(row(page, "My four areas")).toBeVisible();
  await setUp.click();
  await tap(page, "Later");
  await sheet(page).getByRole("slider", { name: "Health" }).fill("2");
  await tap(page, "Next");
  await tap(page, "Unfair");
  await tap(page, "Next");
  await expect(title(page)).toHaveText("Where you stand");
  await tap(page, "Close");
  await setUp.click();
  await expect(title(page)).toHaveText("Where you stand"); // nothing scored in between, and the statements wait for another day
  await tap(page, "Close");
  await look(page, "My four areas");
  await again(page).click();
  await sheet(page).getByRole("slider", { name: "Health" }).fill("8");
  await tap(page, "Save");
  await expect(cells(page, "Health")).toHaveText(["5", "8", "Up 3"]);
  await page.keyboard.press("Escape");
  await setUp.click();
  await expect(title(page)).toHaveText("How is life now?");
  await expect(sheet(page).getByRole("slider", { name: "Health" })).toHaveValue("8");
});

test("while the look back on the week waits, it asks for the scores and nothing else does", async ({ page, supabase }) => {
  await scored(supabase, "2026-12-14", {});
  for (const day of ["2026-12-22", "2026-12-23", "2026-12-24"])
    await wrote(supabase, { day, time: "12:00", note: "A long walk", side: "good" });
  await open(page, "2026-12-28");
  await look(page, "My four areas");
  await expect(cells(page, "Career")).toHaveText(["3"]);
  await expect(again(page)).toHaveCount(0);
  // From Wednesday on it is here again.
  await page.clock.setFixedTime(new Date("2026-12-30T08:00:00+05:30"));
  await page.reload();
  await started(page);
  await look(page, "My four areas");
  await expect(again(page)).toHaveCount(1);
});

// 2026-12-21 is a Monday too, and not later than the real clock, which the database checks.
test("a day with a private entry keeps the table and asks nothing", async ({ page, supabase }) => {
  await scored(supabase, "2026-12-14", {});
  await sql(
    supabase,
    "insert into mood_checks (id, local_date, created_at, updated_at, note, is_private) values (gen_random_uuid(), '2026-12-21', $1, $1, 'Dark', true)",
    ["2026-12-21T02:00:00Z"],
  );
  await open(page, "2026-12-21");
  await look(page, "My four areas");
  await expect(again(page)).toHaveCount(0);
});

test("before the first scoring there is nothing, and six fit on a phone", async ({ page, supabase }) => {
  await open(page, "2026-12-28");
  await expect(region(page, "My 30 days")).toBeVisible();
  await expect(row(page, "My four areas")).toHaveCount(0);
  for (const [n, day] of ["2026-12-14", "2026-12-20", "2026-12-27", "2027-01-03", "2027-01-10", "2027-01-17"].entries())
    await scored(supabase, day, { relationships: 10, money: 10 - n, days: { relationships: 7, money: n } });
  await page.clock.setFixedTime(new Date("2027-01-17T08:00:00+05:30"));
  await page.reload();
  await started(page);
  await look(page, "My four areas");
  await expect(cells(page, "Money")).toHaveText(["10", "9", "8", "7", "6", "5", "Down 5"]);
  await expect(cells(page, "Days I kept to my spending plan")).toHaveText(["0", "1", "2", "3", "4", "5", "Up 5"]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const [table, section] = [await mine(page).getByRole("table").boundingBox(), await mine(page).boundingBox()];
  expect(table!.width).toBeLessThanOrEqual(section!.width);
});
