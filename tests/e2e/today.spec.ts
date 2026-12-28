import { ANNA } from "../db/harness.ts";
import { comeBack, entries, openOnes, say, sheet, tap, title } from "./box";
import { ownTask, region } from "./coach";
import { expect, started, test } from "./test";

const at = (time: string, day = "2026-12-21") => new Date(`${day}T${time}:00+05:30`);
/** Nothing is written yet, so the app thinks of it. */
const TASK = ownTask("2026-12-21");
const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;

type Db = { as(user: string): { query(sql: string, values?: unknown[]): Promise<unknown[]> } };
/** An entry about being cut off, with what he meant to say, from yesterday. */
async function yesterday(db: Db, n = 1, { day = "2026-12-20", choice = "say" as string | null, due = "2026-12-21" as string | null } = {}) {
  const time = `${day}T0${n}:00:00Z`;
  await db.as(ANNA).query(
    `insert into mood_checks (id, local_date, created_at, updated_at, side, emotion, note, source, review)
     values ($1, $2, $3, $3, 'tough', 'Frustrated', $4, 'check', '{"pattern":"unheard","place":"work","strength":2,"step":null,"lighter":null}')`,
    [id(n), day, time, `Cut off ${n}`],
  );
  await db.as(ANNA).query(
    `insert into situations (id, local_date, created_at, updated_at, mood_check_id, note, choice, words, due_on, status)
     values ($1, $2, $3, $3, $4, $5, $6, $7, $8, 'open')`,
    [id(n + 4), day, time, id(n), `Cut off ${n}`, choice, choice && `Words ${n}`, due],
  );
}

test("asks for a check-in only when it is due", async ({ page }) => {
  await page.clock.install({ time: at("08:00") });
  await page.goto("/today");
  await started(page);
  await expect(page.getByText("Next check-in at 10 am")).toBeVisible();
  await page.clock.setSystemTime(at("14:05"));
  await page.clock.runFor(20_000);
  const card = page.getByRole("region", { name: "How is it going so far?" });
  await card.getByRole("button", { name: "Good" }).click();
  await tap(page, "Steady");
  await expect(sheet(page)).toBeHidden();
  await expect(card).toHaveCount(0);
  await expect(page.getByText("Next check-in at 6 pm")).toBeVisible();
  // The next one says since when, as the reminder does.
  await page.clock.setSystemTime(at("18:05"));
  await page.clock.runFor(20_000);
  await expect(page.getByRole("region", { name: "How have you been since 2:05 pm today?" })).toBeVisible();
});

test("one question at a time about what is still open", async ({ page, supabase }) => {
  await yesterday(supabase.db, 1);
  await yesterday(supabase.db, 2);
  await page.clock.install({ time: at("10:30") });
  await page.goto("/today");
  await expect(openOnes(page)).toHaveCount(2);
  await expect(page.getByText("Did you say it?")).toHaveCount(1);
  await expect(openOnes(page).first()).toContainText("Words 1");
  await page.getByRole("button", { name: "Not yet" }).click();
  await expect(openOnes(page).nth(1)).toContainText("Did you say it?");
  await expect
    .poll(() => supabase.db.as(ANNA).query("select due_on::text d from situations order by created_at"))
    .toEqual([{ d: "2026-12-22" }, { d: "2026-12-21" }]);

  await openOnes(page).nth(1).getByRole("button", { name: "Yes" }).click();
  await expect(title(page)).toHaveText("You said it.");
  await sheet(page).getByLabel("How did it go?").fill("He listened this time");
  await tap(page, "Keep it as a win");
  await expect(sheet(page)).toBeHidden();
  await expect(openOnes(page)).toHaveCount(1);
  await expect
    .poll(() => supabase.db.as(ANNA).query("select s.status, s.outcome, w.note from situations s join wins w on w.situation_id = s.id"))
    .toEqual([{ status: "closed", outcome: "He listened this time", note: "He listened this time" }]);
});

test("a week later it asks once whether to let go", async ({ page, supabase }) => {
  await yesterday(supabase.db, 1, { day: "2026-12-13", due: "2026-12-14" });
  await page.clock.install({ time: at("10:30") });
  await page.goto("/today");
  await expect(openOnes(page)).toContainText(["open for a week"]);
  await openOnes(page).getByRole("button", { name: "Keep it" }).click();
  await expect(openOnes(page).getByRole("button", { name: "Keep it" })).toHaveCount(0);
  await expect
    .poll(() => supabase.db.as(ANNA).query("select due_on::text d from situations"))
    .toEqual([{ d: "2027-01-20" }]);
});

test("shows three open ones, and the rest with one tap", async ({ page, supabase }) => {
  for (const n of [1, 2, 3, 4]) await yesterday(supabase.db, n);
  await page.clock.install({ time: at("10:30") });
  await page.goto("/today");
  await expect(openOnes(page)).toHaveCount(3);
  await page.getByRole("button", { name: "and 1 more" }).click();
  await expect(openOnes(page)).toHaveCount(4);
});

test("three unfinished ones never hide the one he promised to do", async ({ page, supabase }) => {
  for (const n of [1, 2, 3]) await yesterday(supabase.db, n, { choice: null, due: null });
  await yesterday(supabase.db, 4);
  await page.clock.install({ time: at("10:30") });
  await page.goto("/today");
  await expect(openOnes(page)).toHaveCount(3);
  await expect(openOnes(page).first()).toContainText("Words 4");
  await expect(openOnes(page).first()).toContainText("Did you say it?");
});

test("deleting an entry says what goes with it, and removes it everywhere", async ({ page, supabase, otherDevice }) => {
  await page.clock.install({ time: at("14:20") });
  await page.goto("/today");
  await started(page);
  await say(page, "He cut me off three times in the review");
  await tap(page, "Later");
  await expect.poll(() => supabase.db.as(ANNA).query("select 1 from situations")).toHaveLength(1);
  const other = await otherDevice();
  await other.clock.install({ time: at("14:21") });
  await other.goto("/today");
  await expect(openOnes(other)).toHaveCount(1);

  await entries(page).getByRole("button").click();
  await tap(page, "Delete");
  await expect(sheet(page)).toContainText("Delete this for good? What is still open about it goes too.");
  await tap(page, "Delete");
  await expect(sheet(page)).toBeHidden();
  await expect(entries(page)).toHaveCount(0);
  await expect(openOnes(page)).toHaveCount(0);
  await expect(page.getByTestId("mark")).toHaveCount(0);
  await expect
    .poll(() => supabase.db.as(ANNA).query("select note from mood_checks union all select note from situations"))
    .toEqual([{ note: null }, { note: null }]);
  await comeBack(other);
  await expect(openOnes(other)).toHaveCount(0);
  await expect(entries(other)).toHaveCount(0);
});

test("nothing is wider than the screen", async ({ page, supabase }) => {
  await yesterday(supabase.db, 1);
  await page.clock.install({ time: at("14:20") });
  await page.goto("/today");
  await started(page);
  await say(page, `He ignored me ${"verylongword".repeat(20)}`);
  await tap(page, "Later");
  await expect(entries(page)).toHaveCount(1);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(wide).toBeLessThanOrEqual(0);
});

test("the first day already helps: where to start, one thing to do and a feeling", async ({ page, context }) => {
  await page.clock.install({ time: at("10:30") });
  const sent: string[] = [];
  context.on("request", (request) => sent.push(request.url()));
  await page.goto("/today");
  await started(page);
  await expect(region(page, "Let me get to know you")).toContainText("About ten questions, made from what you have told me.");
  const card = region(page, "For today");
  await expect(card).toContainText(TASK.full);
  await expect(card).toContainText("Tense: drop your shoulders and breathe out slowly, twice.");
  await expect(region(page, "How is it going so far?").getByRole("button", { name: "Tough" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  const before = sent.length;
  for (const tab of ["Growth", "Me", "Today"]) await page.getByRole("link", { name: tab }).filter({ visible: true }).click();
  await expect(card).toBeVisible();
  expect(sent.length).toBe(before);
});

test("after something tough, For today says how to handle that feeling", async ({ page }) => {
  await page.clock.install({ time: at("14:20") });
  await page.goto("/today");
  await started(page);
  await say(page, "He cut me off three times in the review");
  await tap(page, "Later");
  await expect(region(page, "For today")).toContainText("Frustrated: ");
  await expect(region(page, "For today")).not.toContainText("Tense");
});

test("Did it stays after a reload, reaches the other device, and can be undone", async ({ page, supabase, otherDevice }) => {
  await page.clock.install({ time: at("14:20") });
  await page.goto("/today");
  await started(page);
  const didIt = (p: typeof page) => region(p, "For today").getByRole("button", { name: "Did it" });
  let sent = 0;
  page.on("request", (r) => (sent += Number(r.method() === "POST" && r.url().includes("/daily_cards"))));
  await didIt(page).click();
  await expect(didIt(page)).toHaveAttribute("aria-pressed", "true");
  const saved = () => supabase.db.as(ANNA).query("select task_done d, focus from daily_cards");
  await expect.poll(saved).toEqual([{ d: "full", focus: TASK.full }]);
  await page.clock.runFor(3_000);
  await page.waitForLoadState("networkidle");
  expect(sent).toBe(1); // one tap is saved once
  await page.reload();
  await expect(didIt(page)).toHaveAttribute("aria-pressed", "true");
  const other = await otherDevice();
  await other.clock.install({ time: at("14:21") });
  await other.goto("/today");
  await expect(didIt(other)).toHaveAttribute("aria-pressed", "true");
  await didIt(other).click();
  await expect(didIt(other)).toHaveAttribute("aria-pressed", "false");
  await expect.poll(saved).toEqual([{ d: null, focus: TASK.full }]);
});

test("the small version stands there after one tap, and counts like the full one", async ({ page, supabase }) => {
  await page.clock.install({ time: at("14:20") });
  await page.goto("/today");
  await started(page);
  const card = region(page, "For today");
  await expect(card).toContainText(TASK.full);
  await card.getByRole("button", { name: "Small version today" }).click();
  await expect(card).toContainText(TASK.small);
  await expect(card).not.toContainText(TASK.full);
  await page.reload();
  await expect(card).toContainText(TASK.small);
  await card.getByRole("button", { name: "The full one" }).click();
  await expect(card).toContainText(TASK.full);
  await card.getByRole("button", { name: "Small version today" }).click();
  await card.getByRole("button", { name: "Did it" }).click();
  await expect(card.getByRole("button", { name: "The full one" })).toHaveCount(0);
  await expect.poll(() => supabase.db.as(ANNA).query("select task_done d, focus from daily_cards")).toEqual([{ d: "small", focus: TASK.full }]);
});

test("after two days without it the small version stands there first, and nothing says why", async ({ page, supabase }) => {
  await supabase.db.as(ANNA).query(
    "insert into daily_cards (id, local_date, focus, task_done) values (gen_random_uuid(), '2026-12-18', 'Tidy the desk.', 'full')",
  );
  await page.clock.install({ time: at("14:20") });
  await page.goto("/today");
  await started(page);
  await expect(region(page, "For today")).toContainText(TASK.small);
  await expect(region(page, "For today")).not.toContainText(/miss|days|streak|again/i);
});

test("Did it, tapped offline, never replaces what he typed on the other device", async ({ page, context, supabase, otherDevice }) => {
  await page.clock.install({ time: at("14:20") });
  await page.goto("/today");
  await started(page);
  await page.waitForLoadState("networkidle");
  await context.setOffline(true);
  const other = await otherDevice();
  await other.clock.install({ time: at("14:10") });
  await other.goto("/today");
  await started(other);
  await region(other, "For today").getByRole("button", { name: "Edit the one thing" }).click();
  await sheet(other).getByRole("textbox").fill("One calm line");
  await tap(other, "Save");
  const saved = () => supabase.db.as(ANNA).query("select focus, task_done d from daily_cards");
  await expect.poll(saved).toEqual([{ focus: "One calm line", d: null }]);

  const didIt = region(page, "For today").getByRole("button", { name: "Did it" });
  await didIt.click();
  await expect(didIt).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(300); // long enough to be saved, if it were
  await context.setOffline(false);
  await expect.poll(saved).toEqual([{ focus: "One calm line", d: "full" }]);
  await expect(didIt).toHaveAttribute("aria-pressed", "true");
});

test("on a day with something private there is no advice at all", async ({ page }) => {
  await page.clock.install({ time: at("14:20") });
  await page.goto("/today");
  await started(page);
  await expect(region(page, "For today")).toBeVisible();
  await say(page, "I want to end my life");
  await tap(page, "Done");
  await expect(region(page, "For today")).toHaveCount(0);
  await expect(region(page, "Let me get to know you")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Talk to someone" }).filter({ visible: true })).toBeVisible();
});
