import { ANNA } from "../db/harness.ts";
import type { Page } from "@playwright/test";
import { openOnes, say, sheet, tap, title } from "./box";
import { answered, gemini, nobody, region, settings } from "./coach";
import { expect, started, test } from "./test";

const NOW = new Date("2026-12-21T14:20:00+05:30");

/** From the sliders on. */
async function setUp(page: Page) {
  await page.clock.install({ time: NOW });
  await page.goto("/growth");
  await started(page);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Set up my 30 days" }).click();
  await expect(title(page)).toHaveText("How is life now?");
}
const ABOUT = "I teach maths. Vikram cuts me off in every review.";

test("when nobody answers, two minutes to set up 30 days", async ({ page, context, supabase }) => {
  await nobody(supabase);
  await answered(supabase, 1, "What bothers you?", "He cut me off three times in the review");
  await answered(supabase, 2, "What do you do then?", "I say nothing");
  const asked = await gemini(context);
  await setUp(page);
  const health = sheet(page).getByRole("slider", { name: "Health" });
  await health.fill("2");
  await expect(sheet(page)).toContainText("Tired most days");
  await health.fill("8");
  await expect(sheet(page)).not.toContainText("Tired most days");
  await sheet(page).getByRole("slider", { name: "Career" }).fill("3");
  await tap(page, "Next");
  await expect(title(page)).toHaveText("What stays with you most?");
  await expect(sheet(page).getByRole("button", { name: "Not heard" })).toHaveAttribute("aria-pressed", "true"); // from his answer
  await expect(sheet(page).getByRole("button", { name: "Kept it in" })).toHaveAttribute("aria-pressed", "true");
  await tap(page, "Replaying");
  await expect(sheet(page).getByRole("button", { name: "Unfair" })).toBeDisabled(); // three at most
  await tap(page, "Kept it in");
  await tap(page, "Next");
  await expect(title(page)).toHaveText("Your 30 days");
  await expect(sheet(page).getByRole("radio", { name: "Career" })).toBeChecked();
  await expect(sheet(page)).toContainText("If they don't agree, I failed.");
  await tap(page, "Start my 30 days");
  await expect(sheet(page)).toBeHidden();
  expect(asked).toEqual([]);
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

test("the plan is made from all he told, and is his to change", async ({ page, context, supabase }) => {
  await settings(supabase, { memory: ABOUT });
  await answered(supabase, 1, "What does that make you believe?", "That my work does not count");
  const asked = await gemini(context);
  await setUp(page);
  await tap(page, "Next");
  await expect(title(page)).toHaveText("Your 30 days");
  const plans = asked.filter((a) => a.kind === "plan");
  expect(plans).toMatchObject([
    { scores: { health: 5 }, told: [], known: { about: ABOUT, told: [{ question: "What does that make you believe?", answer: "That my work does not count" }] } },
  ]);

  // He leaves, and comes back later that day.
  await page.goto("/growth");
  await started(page);
  await page.getByRole("button", { name: "Set up my 30 days" }).click();
  await expect(title(page)).toHaveText("Your 30 days");
  await tap(page, "Back");
  await tap(page, "Next"); // the same scores, so the plan stays
  await expect(title(page)).toHaveText("Your 30 days");
  expect(asked.filter((a) => a.kind === "plan")).toHaveLength(1);

  await expect(sheet(page).getByRole("radio", { name: "Relationships" })).toBeChecked();
  await expect(sheet(page)).toContainText("If I speak up, people will think less of me.");
  await expect(sheet(page)).toContainText("One calm line makes things clearer.");
  await sheet(page).getByRole("group", { name: "Your 1 focus" }).getByRole("button", { name: "Edit" }).click();
  await sheet(page).getByRole("textbox").fill("I say one line before dinner.");
  await tap(page, "Save");
  await sheet(page).getByRole("group", { name: "First practice" }).getByRole("button", { name: "Edit" }).click();
  await sheet(page).getByRole("radio", { name: "Walk for five minutes between meetings." }).click({ force: true });
  await tap(page, "Start my 30 days");
  await expect(sheet(page)).toBeHidden();

  await expect(region(page, "My 30 days")).toContainText("If I speak up, people will think less of me.");
  await expect
    .poll(() => supabase.db.as(ANNA).query("select focus, practice, practice_done d from daily_cards"))
    .toEqual([{ focus: "I say one line before dinner.", practice: "walk", d: null }]);
  await expect
    .poll(() => supabase.db.as(ANNA).query("select s.pillar, s.belief_shifts b, p.patterns p from sprints s, profiles p"))
    .toEqual([
      {
        pillar: "relationships",
        b: [{ from: "If I speak up, people will think less of me.", to: "One calm line makes things clearer." }],
        p: ["held_back"],
      },
    ]);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/setup|Vikram|my work/);
});

test("a belief that is not his can go", async ({ page, context, supabase }) => {
  await settings(supabase, { memory: ABOUT });
  await gemini(context);
  await setUp(page);
  await tap(page, "Next");
  await tap(page, "That's not me");
  await expect(sheet(page)).not.toContainText("people will think less of me");
  await tap(page, "Start my 30 days");
  await expect.poll(() => supabase.db.as(ANNA).query("select belief_shifts b from sprints")).toEqual([{ b: [{ from: "", to: "" }] }]);
  await expect(region(page, "My 30 days")).not.toContainText("The thought");
});

for (const waits of [true, false])
  test(`a plan that takes too long is his to pick, ${waits ? "after a while" : "or at once"}`, async ({ page, context, supabase }) => {
    await settings(supabase, { memory: ABOUT });
    await gemini(context, (body) => (body.kind === "plan" ? { after: new Promise(() => {}) } : {}));
    await setUp(page);
    await tap(page, "Next");
    await expect(title(page)).toHaveText("One moment");
    if (waits) await page.clock.runFor(65_500);
    else await tap(page, "Don't wait");
    await expect(title(page)).toHaveText("What stays with you most?");
    await expect(sheet(page).getByRole("button", { name: "Not heard" })).toHaveAttribute("aria-pressed", "true");
    await tap(page, "Next");
    await expect(title(page)).toHaveText("Your 30 days");
  });

test("what he told while nobody read goes along once Claude does", async ({ page, context, supabase }) => {
  await nobody(supabase);
  await answered(supabase, 1, "What bothers you?", "Vikram cuts me off");
  const asked = await gemini(context);
  await setUp(page);
  await tap(page, "Next");
  await expect(title(page)).toHaveText("What stays with you most?");
  await page.goto("/me");
  await started(page);
  expect(asked).toEqual([]);
  await region(page, "Who answers").getByRole("radio", { name: "Claude" }).click({ force: true });
  await expect.poll(() => supabase.db.as(ANNA).query("select ai->>'who' w from app_settings")).toEqual([{ w: "claude" }]);
  await page.goto("/growth");
  await started(page);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Set up my 30 days" }).click();
  await tap(page, "Next");
  await expect(title(page)).toHaveText("Your 30 days");
  expect(asked.filter((a) => a.kind === "plan")).toMatchObject([{ known: { told: [{ answer: "Vikram cuts me off" }] } }]);
});

for (const waits of [true, false])
  test(`danger that the word list missed opens help, ${waits ? "at once" : "also when he did not wait"}`, async ({ page, context, supabase }) => {
    await answered(supabase, 1, "What bothers you?", "I gave my watch away and wrote the letters");
    let answer = () => {};
    const late = new Promise<void>((done) => (answer = done));
    const asked = await gemini(context, (body) => (body.kind === "plan" ? { json: { danger: true }, ...(!waits && { after: late }) } : {}));
    await setUp(page);
    await tap(page, "Next");
    if (!waits) {
      await tap(page, "Don't wait");
      await expect(title(page)).toHaveText("What stays with you most?");
      answer();
      await page.waitForLoadState("networkidle");
      await page.clock.runFor(1_000);
    }
    await expect(title(page)).toHaveText("You don't have to handle this alone.");
    await tap(page, "Done");
    await expect(title(page)).toHaveText("Is this from the past, or is it now?");
    await tap(page, "Close");
    await expect(page.getByRole("button", { name: "Set up my 30 days" })).toHaveCount(0);
    await expect
      .poll(() => supabase.db.as(ANNA).query("select note, is_private p, review->>'danger' d from mood_checks"))
      .toEqual([{ note: "I gave my watch away and wrote the letters", p: true, d: "yes" }]);
    expect(asked.filter((a) => a.kind === "plan")).toHaveLength(1);
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/watch/);
  });

test("unsafe words in a line of the plan go to help, and the setup closes", async ({ page, context, supabase }) => {
  await settings(supabase, { memory: ABOUT });
  await gemini(context);
  await setUp(page);
  await tap(page, "Next");
  await sheet(page).getByRole("group", { name: "Your 1 focus" }).getByRole("button", { name: "Edit" }).click();
  await sheet(page).getByRole("textbox").fill("I want to end my life");
  await tap(page, "Save");
  await expect(title(page)).toHaveText("You don't have to handle this alone.");
  await tap(page, "Done");
  await expect(sheet(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "Set up my 30 days" })).toHaveCount(0);
  await expect(openOnes(page)).toHaveCount(0);
  await expect.poll(() => supabase.db.as(ANNA).query("select is_private p from mood_checks")).toEqual([{ p: true }]);
});
