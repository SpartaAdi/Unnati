import { ANNA } from "../db/harness.ts";
import { comeBack, entries, note, openOnes, say, sheet, tap, title } from "./box";
import { startEvening } from "./coach";
import { expect, FAILED_REQUEST, started, test } from "./test";

const at = (time: string, day = "2026-12-21") => new Date(`${day}T${time}:00+05:30`);
const region = (page: Parameters<typeof sheet>[0], name: string) => page.getByRole("region", { name });

/** The whole morning card is there without scrolling, above the bar. */
async function inReach(page: Parameters<typeof sheet>[0]) {
  const done = (await region(page, "Good morning").getByRole("button", { name: "Done" }).boundingBox())!;
  const dock = await page.getByTestId("dock").boundingBox();
  expect(done.y + done.height).toBeLessThanOrEqual(dock?.y ?? page.viewportSize()!.height);
}

test("an evening of two minutes, and the morning card it makes", async ({ page, supabase, otherDevice }) => {
  await page.clock.install({ time: at("14:20") });
  await page.goto("/today");
  await started(page);
  await say(page, "He cut me off three times in the review");
  await tap(page, "Later");
  await page.clock.setSystemTime(at("21:05"));
  await page.clock.runFor(20_000);
  await startEvening(page);
  await expect(sheet(page)).toContainText("1 tough.");
  await sheet(page).getByRole("textbox").fill("Dinner helped. Felt calm by the end.");
  await tap(page, "Good");
  await expect(title(page)).toHaveText("One good thing");
  await sheet(page).getByRole("textbox").fill("Tea with my wife");
  await tap(page, "Save");
  await expect(title(page)).toHaveText("Tomorrow");
  const focus = sheet(page).getByLabel("Your 1 focus");
  await expect(focus).toHaveValue("If someone cuts me off or won't agree, I pause, and say: let me finish this point.");
  await focus.fill("If he cuts in, I finish my sentence.");
  await tap(page, "Close the day");
  await expect(sheet(page)).toBeHidden();
  await expect(region(page, "Close the day")).toHaveCount(0);
  await expect(page.getByText("Day closed. Rest well.")).toBeVisible();
  await expect(entries(page)).toHaveCount(3);
  await expect
    .poll(() => supabase.db.as(ANNA).query("select focus, remember, feel, local_date::text d, done_at from daily_cards"))
    .toEqual([
      // His words stay where he wrote them. The card only looks them up.
      { focus: "If he cuts in, I finish my sentence.", remember: null, feel: null, d: "2026-12-22", done_at: null },
    ]);
  expect(await supabase.db.as(ANNA).query("select local_date::text d from evenings")).toEqual([{ d: "2026-12-21" }]);
  expect(await supabase.db.as(ANNA).query("select source from mood_checks order by created_at")).toEqual([
    { source: "check" },
    { source: "evening" },
  ]);

  // The next morning, on the other device.
  const other = await otherDevice();
  await other.clock.install({ time: at("07:30", "2026-12-22") });
  await other.goto("/today");
  const morning = region(other, "Good morning");
  await expect(morning).toContainText("If he cuts in, I finish my sentence.");
  await expect(morning).toContainText("Tea with my wife");
  await expect(morning).toContainText("Grounded");
  await morning.getByRole("button", { name: "Done" }).click();
  await expect(morning).toHaveCount(0);
  await expect(region(other, "For today")).toContainText("If he cuts in, I finish my sentence.");
  await region(other, "For today").getByRole("button", { name: "Edit" }).click();
  await sheet(other).getByLabel("Your 1 focus").fill("I finish my sentence.");
  await tap(other, "Save");
  await expect(region(other, "For today")).toContainText("I finish my sentence.");
});

test("every step of the evening can be skipped", async ({ page, supabase }) => {
  await page.clock.install({ time: at("00:30", "2026-12-22") }); // after midnight it is still Monday's evening
  await page.goto("/today");
  await started(page);
  await startEvening(page);
  await expect(sheet(page)).toContainText("Nothing written today, and that's fine.");
  await tap(page, "Skip");
  await tap(page, "Skip");
  await tap(page, "Close the day");
  await expect(sheet(page)).toBeHidden();
  await expect
    .poll(() => supabase.db.as(ANNA).query("select e.local_date::text e, c.local_date::text c from evenings e, daily_cards c"))
    .toEqual([{ e: "2026-12-21", c: "2026-12-22" }]);
  expect(await supabase.db.as(ANNA).query("select 1 from mood_checks")).toHaveLength(0);
});

test("a skipped evening still gives a morning card", async ({ page, supabase }) => {
  await page.clock.install({ time: at("18:20") });
  await page.goto("/today");
  await started(page);
  await say(page, "I keep thinking about what she said yesterday");
  await tap(page, "Later");
  await page.clock.setSystemTime(at("08:00", "2026-12-22"));
  await page.clock.runFor(20_000);
  await region(page, "Good morning").getByRole("button", { name: "Done" }).click();
  await expect(region(page, "For today")).toContainText("replay");
  await expect.poll(() => supabase.db.as(ANNA).query("select done_at is not null d from daily_cards")).toEqual([{ d: true }]);
});

test("unsafe words in the evening go to human help", async ({ page }) => {
  await page.clock.install({ time: at("21:30") });
  await page.goto("/today");
  await started(page);
  await startEvening(page);
  await sheet(page).getByRole("textbox").fill("I want to end my life");
  await tap(page, "Tough");
  await expect(title(page)).toHaveText("You don't have to handle this alone.");
  await expect(openOnes(page)).toHaveCount(0);
});

test("unsafe words open help even when this device can't save them", async ({ page }) => {
  await page.clock.install({ time: at("21:30") });
  await page.goto("/today");
  await started(page);
  const HELP = "You don't have to handle this alone.";
  const full = (on: boolean) =>
    page.evaluate((on) => {
      const store = IDBObjectStore.prototype as unknown as { put: unknown; real?: unknown };
      store.real ??= store.put;
      store.put = on
        ? () => {
            throw new DOMException("full", "QuotaExceededError");
          }
        : store.real;
    }, on);
  await full(true);
  await startEvening(page);
  await expect(title(page)).toHaveText("How was today?");
  await sheet(page).getByRole("textbox").fill("I want to end my life");
  await tap(page, "Tough");
  await expect(title(page)).toHaveText(HELP);
  await tap(page, "Done");
  // His words are still in the box, and a box that is no entry does the same.
  await startEvening(page);
  await expect(title(page)).toHaveText("How was today?");
  await expect(sheet(page).getByRole("textbox")).toHaveValue("I want to end my life");
  await tap(page, "Skip");
  await sheet(page).getByRole("textbox").fill("I want to end my life");
  await tap(page, "Save");
  await expect(title(page)).toHaveText(HELP);
});

test("a good note becomes tomorrow's reminder", async ({ page }) => {
  await page.clock.install({ time: at("18:20") });
  await page.goto("/today");
  await started(page);
  await say(page, "He cut me off three times in the review"); // the longest lines in the playbook
  await tap(page, "Later");
  await note(page, "Long walk with papa");
  await page.clock.setSystemTime(at("08:00", "2026-12-22"));
  await page.clock.runFor(20_000);
  await expect(region(page, "Good morning")).toContainText("Long walk with papa");
  await inReach(page);
});

test("a good thing he deleted is gone from the card too", async ({ page }) => {
  await page.clock.install({ time: at("21:30") });
  await page.goto("/today");
  await started(page);
  await startEvening(page);
  await tap(page, "Skip");
  await sheet(page).getByRole("textbox").fill("Long call with Priya");
  await tap(page, "Save");
  await expect(sheet(page)).toContainText("Long call with Priya");
  await tap(page, "Close the day");
  await entries(page).getByRole("button").click();
  await tap(page, "Delete");
  await tap(page, "Delete");
  await expect(entries(page)).toHaveCount(0);
  await page.clock.setSystemTime(at("08:00", "2026-12-22"));
  await page.clock.runFor(20_000);
  await expect(region(page, "Good morning")).toBeVisible();
  await expect(region(page, "Good morning")).not.toContainText("Priya");
});

test("today's focus does not change by itself during the day", async ({ page }) => {
  await page.clock.install({ time: at("18:20", "2026-12-20") });
  await page.goto("/today");
  await started(page);
  await say(page, "I keep thinking about what she said yesterday");
  await tap(page, "Later");
  await page.clock.setSystemTime(at("12:30"));
  await page.clock.runFor(20_000);
  const focus = region(page, "For today");
  await expect(focus).toContainText("replay");
  for (const more of ["Way too much work and calls today, I'm overwhelmed", "I'm overwhelmed, too much work again"]) {
    await say(page, more);
    await tap(page, "Later");
  }
  await expect(entries(page)).toHaveCount(2);
  await expect(focus).toContainText("replay");
});

test.describe("a device that has not synced", () => {
  test.use({ expectedErrors: [FAILED_REQUEST] });

  test("Done there keeps the focus he typed on the other one", async ({ page, supabase, otherDevice }) => {
    const mac = await otherDevice();
    await mac.clock.install({ time: at("20:00") });
    await mac.goto("/today");
    await started(mac);
    await note(mac, "Long walk with papa");
    await expect.poll(() => supabase.db.as(ANNA).query("select 1 from mood_checks")).toHaveLength(1);
    await mac.context().setOffline(true);

    await page.clock.install({ time: at("21:30") });
    await page.goto("/today");
    await started(page);
    await startEvening(page);
    await tap(page, "Skip");
    await tap(page, "Skip");
    await sheet(page).getByLabel("Your 1 focus").fill("I call Priya first.");
    await tap(page, "Close the day");
    await expect.poll(() => supabase.db.as(ANNA).query("select focus from daily_cards")).toEqual([{ focus: "I call Priya first." }]);

    await mac.clock.setSystemTime(at("08:00", "2026-12-22"));
    await mac.clock.runFor(20_000);
    await region(mac, "Good morning").getByRole("button", { name: "Done" }).click();
    await expect(region(mac, "Good morning")).toHaveCount(0);
    await mac.context().setOffline(false);
    await comeBack(mac);
    await mac.clock.runFor(1_000);
    await expect(region(mac, "For today")).toContainText("I call Priya first.");
    await expect
      .poll(() => supabase.db.as(ANNA).query("select focus, done_at is not null d from daily_cards"))
      .toEqual([{ focus: "I call Priya first.", d: true }]);
  });
});
