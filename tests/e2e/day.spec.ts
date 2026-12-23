import { ANNA } from "../db/harness.ts";
import { entries, note, openOnes, say, sheet, tap, title } from "./box";
import { expect, started, test } from "./test";

const at = (time: string, day = "2026-12-21") => new Date(`${day}T${time}:00+05:30`);
const region = (page: Parameters<typeof sheet>[0], name: string) => page.getByRole("region", { name });

test("an evening of two minutes, and the morning card it makes", async ({ page, supabase, otherDevice }) => {
  await page.clock.install({ time: at("14:20") });
  await page.goto("/today");
  await started(page);
  await say(page, "He cut me off three times in the review");
  await tap(page, "Later");
  await page.clock.setSystemTime(at("21:05"));
  await page.clock.runFor(20_000);
  await region(page, "Close the day").getByRole("button", { name: "Start" }).click();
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
      { focus: "If he cuts in, I finish my sentence.", remember: "Tea with my wife", feel: "Grounded", d: "2026-12-22", done_at: null },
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
  await morning.getByRole("button", { name: "Done" }).click();
  await expect(morning).toHaveCount(0);
  await expect(region(other, "Today's 1 focus")).toContainText("If he cuts in, I finish my sentence.");
  await region(other, "Today's 1 focus").getByRole("button", { name: "Edit" }).click();
  await sheet(other).getByLabel("Your 1 focus").fill("I finish my sentence.");
  await tap(other, "Save");
  await expect(region(other, "Today's 1 focus")).toContainText("I finish my sentence.");
});

test("every step of the evening can be skipped", async ({ page, supabase }) => {
  await page.clock.install({ time: at("00:30", "2026-12-22") }); // after midnight it is still Monday's evening
  await page.goto("/today");
  await started(page);
  await region(page, "Close the day").getByRole("button", { name: "Start" }).click();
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
  await expect(region(page, "Today's 1 focus")).toContainText("replay");
  await expect.poll(() => supabase.db.as(ANNA).query("select done_at is not null d from daily_cards")).toEqual([{ d: true }]);
});

test("unsafe words in the evening go to human help", async ({ page }) => {
  await page.clock.install({ time: at("21:30") });
  await page.goto("/today");
  await started(page);
  await region(page, "Close the day").getByRole("button", { name: "Start" }).click();
  await sheet(page).getByRole("textbox").fill("I want to end my life");
  await tap(page, "Tough");
  await expect(title(page)).toHaveText("You don't have to handle this alone.");
  await expect(openOnes(page)).toHaveCount(0);
});

test("a good note becomes tomorrow's reminder", async ({ page }) => {
  await page.clock.install({ time: at("18:20") });
  await page.goto("/today");
  await started(page);
  await note(page, "Long walk with papa");
  await page.clock.setSystemTime(at("08:00", "2026-12-22"));
  await page.clock.runFor(20_000);
  await expect(region(page, "Good morning")).toContainText("Long walk with papa");
  // The whole card is in reach without scrolling, above the bar.
  const done = (await region(page, "Good morning").getByRole("button", { name: "Done" }).boundingBox())!;
  const dock = await page.getByTestId("dock").boundingBox();
  expect(done.y + done.height).toBeLessThanOrEqual(dock?.y ?? page.viewportSize()!.height);
});
