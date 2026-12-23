import { ANNA } from "../db/harness.ts";
import { say, sheet, tap, title } from "./box";
import { expect, started, test } from "./test";

const NOW = new Date("2026-12-21T14:20:00+05:30");

test("one minute to set up 30 days", async ({ page, supabase }) => {
  await page.clock.install({ time: NOW });
  await page.goto("/growth");
  await started(page);
  await page.getByRole("button", { name: "Set up my 30 days" }).click();
  const health = sheet(page).getByRole("slider", { name: "Health" });
  await health.fill("2");
  await expect(sheet(page)).toContainText("Tired most days");
  await health.fill("8");
  await expect(sheet(page)).not.toContainText("Tired most days");
  await sheet(page).getByRole("slider", { name: "Career" }).fill("3");
  await tap(page, "Next");
  await expect(title(page)).toHaveText("What stays with you most?");
  for (const name of ["Not heard", "Replaying", "Kept it in"]) await tap(page, name);
  await expect(sheet(page).getByRole("button", { name: "Unfair" })).toBeDisabled(); // three at most
  await tap(page, "Kept it in");
  await tap(page, "Next");
  await expect(title(page)).toHaveText("Your 30 days");
  await expect(sheet(page).getByRole("radio", { name: "Career" })).toBeChecked();
  await tap(page, "Start");
  await expect(sheet(page)).toBeHidden();
  await expect(page.getByText("Day 1 of 30", { exact: true })).toBeVisible();
  await expect
    .poll(() => supabase.db.as(ANNA).query("select pillar, ends_on::text e, jsonb_array_length(feeling_shifts) n from sprints"))
    .toEqual([{ pillar: "career", e: "2027-01-19", n: 2 }]);

  const plan = page.getByRole("region", { name: "My 30 days" });
  await plan.getByRole("button", { name: "Edit" }).first().click();
  await sheet(page).getByRole("textbox").fill("If they cut in, I raise a hand.");
  await tap(page, "Save");
  await expect(plan).toContainText("If they cut in, I raise a hand.");
  await expect(plan).toContainText("Not heard");
});

test("shows what keeps coming up, and keeps wins", async ({ page, supabase }) => {
  await page.clock.install({ time: NOW });
  await page.goto("/growth");
  await started(page);
  await expect(page.getByRole("region", { name: "What keeps coming up" })).toHaveCount(0); // nothing yet, so nothing is shown
  for (let i = 0; i < 2; i++) {
    await say(page, "My manager cut me off in the review again");
    await tap(page, "Later");
  }
  const coming = page.getByRole("region", { name: "What keeps coming up" });
  await expect(coming.getByRole("listitem")).toHaveText([/Not heard.*2 times, mostly at work/]);

  const wins = page.getByRole("region", { name: "Wins" });
  await wins.getByRole("button", { name: "Add" }).click();
  await sheet(page).getByRole("textbox").fill("Asked for ten minutes and got them");
  await tap(page, "Save");
  await expect(wins.getByRole("listitem")).toHaveCount(1);
  await wins.getByRole("listitem").getByRole("button").click();
  await tap(page, "Delete");
  await tap(page, "Delete");
  await expect(wins.getByRole("listitem")).toHaveCount(0);
  await expect.poll(() => supabase.db.as(ANNA).query("select note from wins")).toEqual([{ note: null }]);
});

test("past days open one at a time", async ({ page, supabase }) => {
  await supabase.db.as(ANNA).query(
    `insert into mood_checks (id, local_date, created_at, updated_at, side, emotion, note, source)
     values (gen_random_uuid(), '2026-12-20', '2026-12-20T06:00:00Z', '2026-12-20T06:00:00Z', 'good', 'Calm', 'Slow Sunday', 'check')`,
  );
  await page.clock.install({ time: NOW });
  await page.goto("/growth");
  const days = page.getByRole("region", { name: "Past days" });
  await expect(days).not.toContainText("Slow Sunday");
  await days.getByRole("button", { name: /Sunday/ }).click();
  await expect(days).toContainText("Slow Sunday");
});
