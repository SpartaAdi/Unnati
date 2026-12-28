import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { look, openOnes, row, say, sheet, tap, title } from "./box";
import { allLevels, answered, gemini, nobody, region, settings } from "./coach";
import { expect, started, test } from "./test";

const NOW = new Date("2026-12-21T14:20:00+05:30");

/** From the sliders on. */
async function setUp(page: Page) {
  await page.clock.install({ time: NOW });
  await page.goto("/growth");
  await started(page);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Set up my 30 days" }).click();
  await expect(title(page)).toHaveText("How do you see yourself?");
  await tap(page, "Later");
  await expect(title(page)).toHaveText("How is life now?");
}
const one = (page: Page, name: string) => sheet(page).getByRole("listitem", { name, exact: true });
/** Picks a line from the five. */
const line = (page: Page, ability: string, words: string) => one(page, ability).getByRole("radio", { name: words }).click({ force: true });
const plans = (asked: { kind: string }[]) => asked.filter((a) => a.kind === "month");
const ABOUT = "I teach maths. Vikram cuts me off in every review.";

test("when nobody answers, a few minutes to set up 30 days", async ({ page, context, supabase }) => {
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

  // Nobody guesses his levels, so he says them himself.
  await expect(title(page)).toHaveText("Where you stand");
  await expect(sheet(page).getByRole("button", { name: "Next" })).toBeDisabled();
  await line(page, "Staying calm", "It shows before I notice");
  await expect(one(page, "Staying calm")).toContainText("Level 1");
  await allLevels(page);
  await tap(page, "Next");
  await expect(title(page)).toHaveText("Your 30 days");
  await expect(sheet(page).getByRole("radio", { name: "Career" })).toBeChecked();
  await expect(sheet(page)).toContainText("Now: It shows before I notice");
  await tap(page, "Start my 30 days");
  await expect(sheet(page)).toBeHidden();
  expect(asked).toEqual([]);
  await expect(page.getByText("Day 1 of 30", { exact: true })).toBeVisible();
  await expect
    .poll(() => supabase.db.as(ANNA).query("select pillar, ends_on::text e, jsonb_array_length(feeling_shifts) n from sprints"))
    .toEqual([{ pillar: "career", e: "2027-01-19", n: 2 }]);

  const plan = region(page, "My 30 days");
  await plan.getByRole("button", { name: "Edit" }).first().click();
  await sheet(page).getByRole("textbox").fill("If they cut in, I raise a hand.");
  await tap(page, "Save");
  await expect(plan).toContainText("If they cut in, I raise a hand.");
  await expect(plan).toContainText("Staying calm");
  await expect(region(page, "My levels").getByRole("button", { name: /^Staying calm/ })).toContainText("Level 1");
});

test("the plan is made from all he told, and is his to change", async ({ page, context, supabase }) => {
  await settings(supabase, { memory: ABOUT });
  await answered(supabase, 1, "What does that make you believe?", "That my work does not count");
  const asked = await gemini(context);
  await setUp(page);
  await tap(page, "Next");
  await expect(title(page)).toHaveText("Where you stand");
  expect(plans(asked)).toMatchObject([
    { scores: { health: 5 }, known: { about: ABOUT, told: [{ question: "What does that make you believe?", answer: "That my work does not count" }] } },
  ]);
  // What it thinks of him, and why. He has the last word.
  await expect(one(page, "Speaking up")).toContainText("Level 2");
  await expect(one(page, "Speaking up")).toContainText("You told your sister three days later.");
  await one(page, "Speaking up").getByRole("button", { name: "Change" }).click();
  await one(page, "Speaking up").getByRole("radio").nth(2).click({ force: true });
  await expect(one(page, "Speaking up")).toContainText("Level 3");
  await one(page, "Caring for my body").getByRole("button", { name: "Not for me" }).click();
  await expect(one(page, "Caring for my body")).toHaveCount(0);
  await expect(one(page, "Speaking up").getByRole("button", { name: "Work on this" })).toHaveAttribute("aria-pressed", "true");
  await tap(page, "Next");
  await expect(title(page)).toHaveText("Your 30 days");

  // He leaves, and comes back later that day.
  await page.goto("/growth");
  await started(page);
  await page.getByRole("button", { name: "Set up my 30 days" }).click();
  await expect(title(page)).toHaveText("Your 30 days");
  await tap(page, "Back");
  await expect(one(page, "Speaking up")).toContainText("Level 3");
  await tap(page, "Back");
  await tap(page, "Next"); // the same scores, so the plan stays
  await expect(title(page)).toHaveText("Where you stand");
  await tap(page, "Next");
  expect(plans(asked)).toHaveLength(1);

  await expect(sheet(page).getByRole("radio", { name: "Relationships" })).toBeChecked();
  await expect(sheet(page)).toContainText("If I speak up, people will think less of me.");
  await expect(sheet(page)).toContainText("One calm line makes things clearer.");
  await expect(sheet(page).getByRole("button", { name: "Disciplined" })).toHaveAttribute("aria-pressed", "true");
  await expect(sheet(page)).toContainText("On a full day: Write the line you would say.");
  await tap(page, "Start my 30 days");
  await expect(sheet(page)).toBeHidden();

  const card = region(page, "My 30 days");
  await expect(card).toContainText("If I speak up, people will think less of me.");
  await expect(card).toContainText("As a person, a little more: disciplined");
  await expect
    .poll(() => supabase.db.as(ANNA).query("select local_date::text d, focus, task_done t from daily_cards"))
    .toEqual([{ d: "2026-12-21", focus: "Tell one person today what you liked.", t: null }]);
  await expect
    .poll(() => supabase.db.as(ANNA).query("select s.pillar, s.belief_shifts b, s.goals g, p.patterns p from sprints s, profiles p"))
    .toEqual([
      {
        pillar: "relationships",
        b: [
          { from: "If I speak up, people will think less of me.", to: "One calm line makes things clearer." },
          { from: "If it isn't perfect, it doesn't count.", to: "Ten minutes count." },
        ],
        g: ["disciplined"],
        p: ["held_back"],
      },
    ]);
  await expect
    .poll(() => supabase.db.as(ANNA).query("select abilities a from app_settings"))
    .toEqual([{ a: { speak_up: { level: 3, since: "2026-12-21" }, keep_going: { level: 1, since: "2026-12-21" } } }]);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/setup"|Vikram|my work/);
  // The first task is there today, with the small version that came with it.
  await page.getByRole("link", { name: "Today" }).filter({ visible: true }).click();
  await expect(region(page, "For today")).toContainText("Tell one person today what you liked.");
  await region(page, "For today").getByRole("button", { name: "Small version today" }).click();
  await expect(region(page, "For today")).toContainText("Write the line you would say.");
});

test("a belief that is not his can go, and a new first thing is his own", async ({ page, context, supabase }) => {
  await settings(supabase, { memory: ABOUT });
  await gemini(context);
  await setUp(page);
  await tap(page, "Next");
  await one(page, "Keeping going").getByRole("button", { name: "Work on this" }).click(); // off
  await tap(page, "Next");
  await tap(page, "That's not me");
  await expect(sheet(page)).not.toContainText("people will think less of me");
  await sheet(page).getByRole("group", { name: "First, one thing" }).getByRole("button", { name: "Edit" }).click();
  await sheet(page).getByRole("textbox").fill("I say one line before dinner.");
  await tap(page, "Save");
  await expect(sheet(page)).not.toContainText("On a full day");
  await tap(page, "Start my 30 days");
  await expect.poll(() => supabase.db.as(ANNA).query("select belief_shifts b, daily_actions a from sprints")).toEqual([{ b: [{ from: "", to: "" }], a: null }]);
  await expect.poll(() => supabase.db.as(ANNA).query("select focus from daily_cards")).toEqual([{ focus: "I say one line before dinner." }]);
  await expect(region(page, "My 30 days")).not.toContainText("The thought");
});

test("a plan made late in the evening begins tomorrow with its first thing", async ({ page, context, supabase }) => {
  await settings(supabase, { memory: ABOUT });
  await gemini(context);
  await setUp(page);
  await page.clock.setFixedTime(new Date("2026-12-21T21:40:00+05:30"));
  await tap(page, "Next");
  await tap(page, "Next");
  await tap(page, "Start my 30 days");
  await expect.poll(() => supabase.db.as(ANNA).query("select local_date::text d from daily_cards where focus is not null")).toEqual([{ d: "2026-12-22" }]);
});

for (const waits of [true, false])
  test(`a plan that takes too long is his to pick, ${waits ? "after a while" : "or at once"}`, async ({ page, context, supabase }) => {
    await settings(supabase, { memory: ABOUT });
    await gemini(context, (body) => (body.kind === "month" ? { after: new Promise(() => {}) } : {}));
    await setUp(page);
    await tap(page, "Next");
    await expect(title(page)).toHaveText("One moment");
    if (waits) await page.clock.runFor(95_500);
    else await tap(page, "Don't wait");
    await expect(title(page)).toHaveText("What stays with you most?");
    await expect(sheet(page).getByRole("button", { name: "Not heard" })).toHaveAttribute("aria-pressed", "true");
    await tap(page, "Next");
    await expect(title(page)).toHaveText("Where you stand");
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
  await expect(title(page)).toHaveText("Where you stand");
  expect(plans(asked)).toMatchObject([{ known: { told: [{ answer: "Vikram cuts me off" }] } }]);
});

for (const waits of [true, false])
  test(`danger that the word list missed opens help, ${waits ? "at once" : "also when he did not wait"}`, async ({ page, context, supabase }) => {
    await answered(supabase, 1, "What bothers you?", "I gave my watch away and wrote the letters");
    let answer = () => {};
    const late = new Promise<void>((done) => (answer = done));
    const asked = await gemini(context, (body) => (body.kind === "month" ? { json: { danger: true }, ...(!waits && { after: late }) } : {}));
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
    expect(plans(asked)).toHaveLength(1);
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/watch/);
  });

test("unsafe words in a line of the plan go to help, and the setup closes", async ({ page, context, supabase }) => {
  await settings(supabase, { memory: ABOUT });
  await gemini(context);
  await setUp(page);
  await tap(page, "Next");
  await tap(page, "Next");
  await sheet(page).getByRole("group", { name: "First, one thing" }).getByRole("button", { name: "Edit" }).click();
  await sheet(page).getByRole("textbox").fill("I want to end my life");
  await tap(page, "Save");
  await expect(title(page)).toHaveText("You don't have to handle this alone.");
  await tap(page, "Done");
  await expect(sheet(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "Set up my 30 days" })).toHaveCount(0);
  await expect(openOnes(page)).toHaveCount(0);
  await expect.poll(() => supabase.db.as(ANNA).query("select is_private p from mood_checks")).toEqual([{ p: true }]);
});

test("shows what keeps coming up, and keeps wins", async ({ page, supabase }) => {
  await page.clock.install({ time: NOW });
  await page.goto("/growth");
  await started(page);
  await expect(row(page, "What keeps coming up")).toHaveCount(0); // nothing yet, so nothing is shown
  for (let i = 0; i < 2; i++) {
    await say(page, "My manager cut me off in the review again");
    await tap(page, "Later");
  }
  await expect(row(page, "What keeps coming up")).toContainText("Not heard, 2 times, mostly at work");
  const coming = await look(page, "What keeps coming up");
  await expect(coming.getByRole("listitem")).toHaveText([/Not heard.*2 times/]);
  await page.keyboard.press("Escape");

  await look(page, "Wins");
  await tap(page, "Add");
  await sheet(page).getByRole("textbox").fill("Asked for ten minutes and got them");
  await tap(page, "Save");
  const wins = page.getByRole("dialog", { name: "Wins" }).getByRole("listitem");
  await expect(wins).toHaveCount(1);
  await wins.getByRole("button").click();
  await tap(page, "Delete");
  await tap(page, "Delete");
  await expect(wins).toHaveCount(0);
  await expect.poll(() => supabase.db.as(ANNA).query("select note from wins")).toEqual([{ note: null }]);
});

test("past days open one at a time", async ({ page, supabase }) => {
  await supabase.db.as(ANNA).query(
    `insert into mood_checks (id, local_date, created_at, updated_at, side, emotion, note, source)
     values (gen_random_uuid(), '2026-12-20', '2026-12-20T06:00:00Z', '2026-12-20T06:00:00Z', 'good', 'Calm', 'Slow Sunday', 'check')`,
  );
  await page.clock.install({ time: NOW });
  await page.goto("/growth");
  const days = await look(page, "Past days");
  await expect(days).not.toContainText("Slow Sunday");
  await days.getByRole("button", { name: /Sunday|Yesterday/ }).click();
  await expect(days).toContainText("Slow Sunday");
});
