import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { box, comeBack, entries, note, plus, sheet } from "./box";
import { expect, FAILED_REQUEST, test } from "./test";

test.use({ expectedErrors: [FAILED_REQUEST] });

const drafts = (page: Page) =>
  page.evaluate(() =>
    Object.keys(localStorage)
      .filter((k) => k.startsWith("unnati:draft:"))
      .map((k) => JSON.parse(localStorage.getItem(k)!).text),
  );
const words = (page: Page) => sheet(page).getByLabel("Your words");
const edit = (page: Page) => entries(page).getByRole("button").click();

test("saves at once, even on a slow connection", async ({ page, supabase }) => {
  await page.goto("/today");
  await expect(plus(page)).toBeVisible();
  await expect(entries(page)).toHaveCount(0);
  supabase.setMode("slow");
  await plus(page).click();
  await box(page).fill("Tea with <b>my wife</b>\nऔर शांति");
  const took = await sheet(page).getByRole("button", { name: "Good" }).evaluate(async (button: HTMLButtonElement) => {
    const start = performance.now();
    button.click();
    while (!document.querySelector("section[data-tab=today] li") || document.querySelector("dialog[open]")) {
      await new Promise(requestAnimationFrame);
    }
    return performance.now() - start;
  });
  expect(took).toBeLessThan(100);
  await expect(entries(page)).toHaveCount(1);
  expect(await entries(page).getByTestId("note").innerText()).toBe("Tea with <b>my wife</b>\nऔर शांति");
  await plus(page).click();
  await expect(box(page)).toHaveValue("");
});

test("survives a reload while offline and then reaches the other device", async ({
  page,
  supabase,
  otherDevice,
}) => {
  await page.goto("/today");
  await expect(plus(page)).toBeVisible();
  supabase.setMode("down");
  await note(page, "Offline but fine");
  await page.reload();
  await expect(entries(page)).toHaveText([/Offline but fine/]);
  supabase.setMode("ok");
  await comeBack(page);
  await expect.poll(() => supabase.db.as(ANNA).query("select 1 from mood_checks")).toHaveLength(1);
  const other = await otherDevice();
  await other.goto("/today");
  await expect(entries(other)).toHaveText([/Offline but fine/]);
});

test("edits and deletes reach the other device", async ({ page, supabase, otherDevice }) => {
  await page.goto("/today");
  await note(page, "First");
  const other = await otherDevice();
  const stored = () => supabase.db.as(ANNA).query<{ note: string | null }>("select note from mood_checks");
  await expect.poll(stored).toHaveLength(1);
  await other.goto("/today");

  await edit(other);
  await expect(words(other)).toHaveValue("First");
  await words(other).fill("First, better");
  await sheet(other).getByRole("button", { name: "Save" }).click();
  await expect(entries(other)).toHaveText([/First, better/]);
  await expect.poll(stored).toEqual([{ note: "First, better" }]);
  await comeBack(page);
  await expect(entries(page)).toHaveText([/First, better/]);

  await edit(page);
  await sheet(page).getByRole("button", { name: "Delete" }).click();
  await expect(sheet(page)).toContainText("Delete this for good?");
  await sheet(page).getByRole("button", { name: "Keep it" }).click();
  await expect(sheet(page)).not.toContainText("Delete this for good?");
  await sheet(page).getByRole("button", { name: "Delete" }).click();
  await sheet(page).getByRole("button", { name: "Delete" }).click();
  await expect(sheet(page)).toBeHidden();
  await expect(entries(page)).toHaveCount(0);
  await expect.poll(stored).toEqual([{ note: null }]);
  await comeBack(other);
  await expect(entries(other)).toHaveCount(0);
});

test("keeps the words when the entry was deleted elsewhere during an edit", async ({ page, supabase }) => {
  await page.goto("/today");
  await note(page, "Mine");
  await expect.poll(() => supabase.db.as(ANNA).query("select 1 from mood_checks")).toHaveLength(1);
  await edit(page);
  await words(page).fill("Mine, with a lot more to say");
  await supabase.db
    .as(ANNA)
    .query("update mood_checks set side = null, emotion = null, note = null, source = null, review = null, is_private = null, updated_at = now(), deleted_at = now()");
  await comeBack(page);
  await expect(entries(page)).toHaveCount(0);
  expect(await drafts(page)).toEqual(["Mine, with a lot more to say"]);
  await sheet(page).getByRole("button", { name: "Save" }).click();
  await expect(sheet(page)).toBeHidden();
  await expect(entries(page)).toHaveText([/Mine, with a lot more to say/]);
});

test("saving without a change keeps a newer version that arrived meanwhile", async ({ page, supabase }) => {
  await page.goto("/today");
  await note(page, "Original");
  await expect.poll(() => supabase.db.as(ANNA).query("select 1 from mood_checks")).toHaveLength(1);
  await edit(page);
  await supabase.db.as(ANNA).query("update mood_checks set note = 'Newer', updated_at = now()");
  await comeBack(page);
  await expect(entries(page)).toContainText(["Newer"]);
  await sheet(page).getByRole("button", { name: "Save" }).click();
  await expect(sheet(page)).toBeHidden();
  await expect(entries(page)).toContainText(["Newer"]);
});

test("an old unfinished edit never replaces a newer version without asking", async ({ page, supabase }) => {
  await page.goto("/today");
  await note(page, "Original");
  const inside = words(page);
  const changeElsewhere = async (note: string) => {
    await expect.poll(() => supabase.db.as(ANNA).query("select 1 from mood_checks")).toHaveLength(1);
    await supabase.db.as(ANNA).query("update mood_checks set note = $1, updated_at = now()", [note]);
    await comeBack(page);
    await expect(entries(page)).toContainText([note]);
  };
  // Opened but nothing typed: the newer version is simply shown.
  await edit(page);
  await expect(inside).toHaveValue("Original");
  await page.reload();
  await changeElsewhere("Newer, from the Mac");
  await edit(page);
  await expect(inside).toHaveValue("Newer, from the Mac");
  await expect(sheet(page)).not.toContainText("Unsaved from before");
  // Something typed: both are there, and the person chooses.
  await inside.fill("Typed on the phone");
  await page.reload();
  await edit(page);
  await expect(inside).toHaveValue("Typed on the phone");
  await page.reload();
  await changeElsewhere("Newest, from the Mac");
  await edit(page);
  await expect(inside).toHaveValue("Newest, from the Mac");
  await expect(sheet(page)).toContainText("Unsaved from before");
  await sheet(page).getByRole("button", { name: "Use this instead" }).click();
  await expect(inside).toHaveValue("Typed on the phone");
  await page.reload();
  await edit(page);
  await expect(inside).toHaveValue("Typed on the phone");
  await expect(sheet(page)).not.toContainText("Unsaved from before");
  await sheet(page).getByRole("button", { name: "Save" }).click();
  await expect(entries(page)).toContainText(["Typed on the phone"]);
  expect(await drafts(page)).toEqual([]);
});

for (const where of ["here", "on another device"]) {
  test(`deleting ${where} leaves no unfinished edit behind`, async ({ page, supabase }) => {
    await page.goto("/today");
    await note(page, "Mine");
    await expect.poll(() => supabase.db.as(ANNA).query("select 1 from mood_checks")).toHaveLength(1);
    await edit(page);
    await words(page).fill("Something private");
    expect(await drafts(page)).toHaveLength(1);
    if (where === "here") {
      await sheet(page).getByRole("button", { name: "Delete" }).click();
      await sheet(page).getByRole("button", { name: "Delete" }).click();
    } else {
      await page.keyboard.press("Escape"); // an open box keeps its words
      await supabase.db
        .as(ANNA)
        .query("update mood_checks set side = null, emotion = null, note = null, source = null, review = null, is_private = null, updated_at = now(), deleted_at = now()");
      await comeBack(page);
    }
    await expect(entries(page)).toHaveCount(0);
    await expect.poll(() => drafts(page)).toEqual([]); // goes as the box closes, just after the entry
  });
}

test("an empty box in one tab does not wipe the text in another", async ({ page, context }) => {
  await page.goto("/today");
  const other = await context.newPage();
  await other.goto("/today");
  await plus(other).click();
  await plus(page).click();
  await box(page).fill("Still writing");
  await other.reload();
  expect(await drafts(page)).toEqual(["Still writing"]);
});

test.describe("just after midnight in India, on a device set to New York", () => {
  test.use({ timezoneId: "America/New_York" });
  test("files the entry under the new day in India", async ({ page, supabase }) => {
    await page.clock.install({ time: new Date("2026-12-22T18:25:00Z") }); // 23:55
    await page.goto("/today");
    await note(page, "Late");
    await expect(entries(page)).toHaveCount(1);
    await page.clock.fastForward("15:00"); // 00:10 on the 23rd
    await expect(entries(page)).toHaveCount(0);
    await note(page, "Early");
    await expect(entries(page)).toHaveText([/Early/]);
    await page.clock.runFor(1000);
    await expect
      .poll(() =>
        supabase.db.as(ANNA).query("select note, local_date::text d from mood_checks order by local_date"),
      )
      .toEqual([
        { note: "Late", d: "2026-12-22" },
        { note: "Early", d: "2026-12-23" },
      ]);
  });
});
