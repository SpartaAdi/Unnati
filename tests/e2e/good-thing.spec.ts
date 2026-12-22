import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { expect, FAILED_REQUEST, test } from "./test";

test.use({ expectedErrors: [FAILED_REQUEST] });

const PROMPT = "What went well, or what are you grateful for?";
const list = (page: Page) => page.getByRole("list", { name: "Good things today" });
const items = (page: Page) => list(page).getByRole("listitem");
const add = (page: Page) => page.getByRole("button", { name: "One good thing" }).filter({ visible: true });
const dialog = (page: Page) => page.getByRole("dialog");

async function write(page: Page, text: string) {
  await add(page).click();
  await dialog(page).getByLabel(PROMPT).fill(text);
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();
}
/** The app syncs when it comes back to the front. */
const comeBack = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event("focus")));

test("saves at once, even on a slow connection", async ({ page, supabase }) => {
  await page.goto("/today");
  await expect(list(page)).toHaveCount(0);
  supabase.setMode("slow");
  await add(page).click();
  await expect(dialog(page).getByRole("heading")).toHaveText("One good thing");
  const save = dialog(page).getByRole("button", { name: "Save" });
  await dialog(page).getByLabel(PROMPT).fill("   ");
  await expect(save).toBeDisabled();
  await dialog(page).getByLabel(PROMPT).fill("Tea with <b>my wife</b>\nऔर शांति");
  const took = await save.evaluate(async (button: HTMLButtonElement) => {
    const start = performance.now();
    button.click();
    while (!document.querySelector("section[data-tab=today] li") || document.querySelector("dialog[open]")) {
      await new Promise(requestAnimationFrame);
    }
    return performance.now() - start;
  });
  expect(took).toBeLessThan(100);
  await expect(items(page)).toHaveCount(1);
  expect(await items(page).locator("p").innerText()).toBe("Tea with <b>my wife</b>\nऔर शांति");
  await add(page).click();
  await expect(dialog(page).getByLabel(PROMPT)).toHaveValue("");
});

test("survives a reload while offline and then reaches the other device", async ({ page, supabase, otherDevice }) => {
  await page.goto("/today");
  await expect(add(page)).toBeVisible();
  supabase.setMode("down");
  await write(page, "Offline but fine");
  await page.reload();
  await expect(items(page)).toHaveText([/Offline but fine/]);
  supabase.setMode("ok");
  await comeBack(page);
  await expect.poll(() => supabase.db.as(ANNA).query("select 1 from good_things")).toHaveLength(1);
  const other = await otherDevice();
  await other.goto("/today");
  await expect(items(other)).toHaveText([/Offline but fine/]);
});

test("edits and deletes reach the other device", async ({ page, supabase, otherDevice }) => {
  await page.goto("/today");
  await write(page, "First");
  const other = await otherDevice();
  const stored = () => supabase.db.as(ANNA).query<{ note: string | null }>("select note from good_things");
  await expect.poll(stored).toHaveLength(1);
  await other.goto("/today");

  await items(other).getByRole("button", { name: "Edit" }).click();
  await expect(dialog(other).getByLabel(PROMPT)).toHaveValue("First");
  await dialog(other).getByLabel(PROMPT).fill("First, better");
  await dialog(other).getByRole("button", { name: "Save" }).click();
  await expect(items(other)).toHaveText([/First, better/]);
  await expect.poll(stored).toEqual([{ note: "First, better" }]);
  await comeBack(page);
  await expect(items(page)).toHaveText([/First, better/]);

  await items(page).getByRole("button", { name: "Edit" }).click();
  await dialog(page).getByRole("button", { name: "Delete" }).click();
  await expect(dialog(page)).toContainText("Delete this for good?");
  await dialog(page).getByRole("button", { name: "Keep it" }).click();
  await expect(dialog(page)).not.toContainText("Delete this for good?");
  await dialog(page).getByRole("button", { name: "Delete" }).click();
  await dialog(page).getByRole("button", { name: "Delete" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(items(page)).toHaveCount(0);
  await expect.poll(stored).toEqual([{ note: null }]);
  await comeBack(other);
  await expect(items(other)).toHaveCount(0);
});

test("keeps the words when the entry was deleted elsewhere during an edit", async ({ page, supabase }) => {
  await page.goto("/today");
  await write(page, "Mine");
  await expect.poll(() => supabase.db.as(ANNA).query("select 1 from good_things")).toHaveLength(1);
  await items(page).getByRole("button", { name: "Edit" }).click();
  await dialog(page).getByLabel(PROMPT).fill("Mine, with a lot more to say");
  await supabase.db
    .as(ANNA)
    .query("update good_things set note = null, updated_at = now(), deleted_at = now()");
  await comeBack(page);
  await expect(items(page)).toHaveCount(0);
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(items(page)).toHaveText([/Mine, with a lot more to say/]);
});

test.describe("just after midnight in India, on a device set to New York", () => {
  test.use({ timezoneId: "America/New_York" });
  test("files the entry under the new day in India", async ({ page, supabase }) => {
    await page.clock.install({ time: new Date("2026-12-22T18:25:00Z") }); // 23:55
    await page.goto("/today");
    await write(page, "Late");
    await expect(items(page)).toHaveCount(1);
    await page.clock.fastForward("15:00"); // 00:10 on the 23rd
    await expect(items(page)).toHaveCount(0);
    await write(page, "Early");
    await expect(items(page)).toHaveText([/Early/]);
    await page.clock.runFor(1000);
    await expect
      .poll(() => supabase.db.as(ANNA).query("select note, local_date::text d from good_things order by local_date"))
      .toEqual([
        { note: "Late", d: "2026-12-22" },
        { note: "Early", d: "2026-12-23" },
      ]);
  });
});
