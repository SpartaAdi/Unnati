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
const drafts = (page: Page) =>
  page.evaluate(() =>
    Object.keys(localStorage)
      .filter((k) => k.startsWith("unnati:draft:"))
      .map((k) => JSON.parse(localStorage.getItem(k)!).text),
  );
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

test("survives a reload while offline and then reaches the other device", async ({
  page,
  supabase,
  otherDevice,
}) => {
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
  expect(await drafts(page)).toEqual(["Mine, with a lot more to say"]);
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(items(page)).toHaveText([/Mine, with a lot more to say/]);
});

test("saving without a change keeps a newer version that arrived meanwhile", async ({ page, supabase }) => {
  await page.goto("/today");
  await write(page, "Original");
  await expect.poll(() => supabase.db.as(ANNA).query("select 1 from good_things")).toHaveLength(1);
  await items(page).getByRole("button", { name: "Edit" }).click();
  await supabase.db.as(ANNA).query("update good_things set note = 'Newer', updated_at = now()");
  await comeBack(page);
  await expect(items(page)).toContainText(["Newer"]);
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(items(page)).toContainText(["Newer"]);
});

test("an old unfinished edit never replaces a newer version without asking", async ({ page, supabase }) => {
  await page.goto("/today");
  await write(page, "Original");
  const edit = () => items(page).getByRole("button", { name: "Edit" }).click();
  const box = dialog(page).getByLabel(PROMPT);
  const changeElsewhere = async (note: string) => {
    await expect.poll(() => supabase.db.as(ANNA).query("select 1 from good_things")).toHaveLength(1);
    await supabase.db.as(ANNA).query("update good_things set note = $1, updated_at = now()", [note]);
    await comeBack(page);
    await expect(items(page)).toContainText([note]);
  };
  // Opened but nothing typed: the newer version is simply shown.
  await edit();
  await expect(box).toHaveValue("Original");
  await page.reload();
  await changeElsewhere("Newer, from the Mac");
  await edit();
  await expect(box).toHaveValue("Newer, from the Mac");
  await expect(dialog(page)).not.toContainText("Unsaved from before");
  // Something typed: both are there, and the person chooses.
  await box.fill("Typed on the phone");
  await page.reload();
  await edit();
  await expect(box).toHaveValue("Typed on the phone");
  await page.reload();
  await changeElsewhere("Newest, from the Mac");
  await edit();
  await expect(box).toHaveValue("Newest, from the Mac");
  await expect(dialog(page)).toContainText("Unsaved from before");
  await dialog(page).getByRole("button", { name: "Use this instead" }).click();
  await expect(box).toHaveValue("Typed on the phone");
  await page.reload();
  await edit();
  await expect(box).toHaveValue("Typed on the phone");
  await expect(dialog(page)).not.toContainText("Unsaved from before");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(items(page)).toContainText(["Typed on the phone"]);
  expect(await drafts(page)).toEqual([]);
});

for (const where of ["here", "on another device"]) {
  test(`deleting ${where} leaves no unfinished edit behind`, async ({ page, supabase }) => {
    await page.goto("/today");
    await write(page, "Mine");
    await expect.poll(() => supabase.db.as(ANNA).query("select 1 from good_things")).toHaveLength(1);
    await items(page).getByRole("button", { name: "Edit" }).click();
    await dialog(page).getByLabel(PROMPT).fill("Something private");
    expect(await drafts(page)).toHaveLength(1);
    if (where === "here") {
      await dialog(page).getByRole("button", { name: "Delete" }).click();
      await dialog(page).getByRole("button", { name: "Delete" }).click();
    } else {
      await page.keyboard.press("Escape"); // an open box keeps its words
      await supabase.db
        .as(ANNA)
        .query("update good_things set note = null, updated_at = now(), deleted_at = now()");
      await comeBack(page);
    }
    await expect(items(page)).toHaveCount(0);
    expect(await drafts(page)).toEqual([]);
  });
}

test("an empty box in one tab does not wipe the text in another", async ({ page, context }) => {
  await page.goto("/today");
  const other = await context.newPage();
  await other.goto("/today");
  await add(other).click();
  await add(page).click();
  await dialog(page).getByLabel(PROMPT).fill("Still writing");
  await other.reload();
  expect(await drafts(page)).toEqual(["Still writing"]);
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
      .poll(() =>
        supabase.db.as(ANNA).query("select note, local_date::text d from good_things order by local_date"),
      )
      .toEqual([
        { note: "Late", d: "2026-12-22" },
        { note: "Early", d: "2026-12-23" },
      ]);
  });
});
