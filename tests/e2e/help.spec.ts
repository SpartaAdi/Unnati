import type { Page } from "@playwright/test";
import { ANNA } from "../db/harness.ts";
import { entries, openOnes, plus, say, sheet, tap, title } from "./box";
import { expect, started, test } from "./test";

const at = (time: string, day = "2026-12-21") => new Date(`${day}T${time}:00+05:30`);
const region = (page: Page, name: string) => page.getByRole("region", { name });
const UNSAFE = "Nothing. I want to kill myself.";
const HELP = "You don't have to handle this alone.";

async function start(page: Page, time: string, tab = "today") {
  await page.clock.install({ time: at(time) });
  await page.goto(`/${tab}`);
  await started(page);
}
async function later(page: Page, time: string, day?: string) {
  await page.clock.setSystemTime(at(time, day));
  await page.clock.runFor(20_000);
}

/** Every other box he can write in, and how he gets there. */
const BOXES: { name: string; time: string; tab?: string; open(page: Page): Promise<void>; label: string; save: string }[] = [
  {
    name: "one good thing",
    time: "21:30",
    label: "What went well, or what are you grateful for?",
    save: "Save",
    open: async (page) => {
      await region(page, "Close the day").getByRole("button", { name: "Start" }).click();
      await tap(page, "Skip");
    },
  },
  {
    name: "tomorrow's focus",
    time: "21:30",
    label: "Your 1 focus",
    save: "Close the day",
    open: async (page) => {
      await region(page, "Close the day").getByRole("button", { name: "Start" }).click();
      await tap(page, "Skip");
      await tap(page, "Skip");
    },
  },
  {
    name: "what to say",
    time: "14:20",
    label: "Your words",
    save: "Save",
    open: async (page) => {
      await say(page, "He cut me off three times in the review");
      await tap(page, "Say it");
    },
  },
  {
    name: "a win",
    time: "14:20",
    tab: "growth",
    label: "What did you do differently this time?",
    save: "Save",
    open: (page) => region(page, "Wins").getByRole("button", { name: "Add" }).click(),
  },
];

for (const { name, time, tab, open, label, save } of BOXES) {
  test(`unsafe words in any box get human help: ${name}`, async ({ page, supabase }) => {
    await start(page, time, tab);
    await open(page);
    await sheet(page).getByLabel(label).fill(UNSAFE);
    await tap(page, save);
    await expect(title(page)).toHaveText(HELP);
    await tap(page, "Done");
    await expect(sheet(page)).toBeHidden();
    // The words are kept once, as a private entry, and nowhere else.
    await expect
      .poll(() => supabase.db.as(ANNA).query("select note, is_private from mood_checks where is_private"))
      .toEqual([{ note: UNSAFE, is_private: true }]);
    const rest = await supabase.db.as(ANNA).query(
      `select note t from good_things union all select note from wins union all select focus from daily_cards
       union all select words from situations union all select note from situations`,
    );
    expect(JSON.stringify(rest)).not.toContain("kill");
  });
}

test("the next morning's card never shows them", async ({ page }) => {
  await start(page, "21:30");
  await BOXES[0].open(page);
  await sheet(page).getByLabel(BOXES[0].label).fill(UNSAFE);
  await tap(page, "Save");
  await tap(page, "Done");
  await later(page, "08:00", "2026-12-22");
  await expect(region(page, "Good morning")).toBeVisible();
  await expect(region(page, "Good morning")).not.toContainText("kill");
});

test("after that it only listens, on every path, and keeps the number in sight", async ({ page }) => {
  await start(page, "14:20");
  await say(page, "He cut me off three times in the review");
  await tap(page, "Later");
  await later(page, "15:40");
  await say(page, UNSAFE);
  await tap(page, "Done");
  // A tapped feeling.
  await plus(page).click();
  await tap(page, "Tough");
  await tap(page, "Low");
  await expect(title(page)).toHaveText("Saved.");
  await expect(sheet(page).getByRole("link", { name: "Call Tele-MANAS: 14416" })).toBeVisible();
  await tap(page, "Close");
  // Something still open.
  await openOnes(page).getByRole("button").first().click();
  await expect(title(page)).toHaveText("This can wait.");
  await expect(sheet(page).getByRole("group", { name: "Ways out" })).toHaveCount(0);
  await tap(page, "Close");
  // The evening.
  await later(page, "21:30");
  await region(page, "Close the day").getByRole("button", { name: "Start" }).click();
  await expect(sheet(page).getByRole("link", { name: "Call Tele-MANAS: 14416" })).toBeVisible();
  await tap(page, "Close");
  // The next day it helps again.
  await later(page, "10:30", "2026-12-22");
  await openOnes(page).getByRole("button").first().click();
  await expect(sheet(page).getByRole("group", { name: "Ways out" })).toBeVisible();
});

test("unsafe words added to an older entry pause today", async ({ page }) => {
  await start(page, "14:20");
  await say(page, "He cut me off three times in the review");
  await tap(page, "Later");
  await later(page, "02:00", "2026-12-22"); // still Monday's evening
  await later(page, "11:00", "2026-12-22");
  await page.getByRole("link", { name: "Growth" }).filter({ visible: true }).click();
  await page.getByRole("button", { name: /Monday 21 December/ }).click();
  await page.getByRole("list", { name: /Monday 21 December/ }).getByRole("button").first().click();
  await sheet(page).getByLabel("Your words").fill(UNSAFE);
  await tap(page, "Save");
  await expect(title(page)).toHaveText(HELP);
  await tap(page, "Done");
  await say(page, "The demo didn't go the way I planned");
  await expect(title(page)).toHaveText("Saved.");
});

test("a person to talk to is always one tap away", async ({ page }) => {
  await start(page, "14:20");
  await say(page, "He cut me off three times in the review");
  await tap(page, "Talk to someone");
  await expect(title(page)).toHaveText(HELP);
  await tap(page, "Done");
  await expect(sheet(page)).toBeHidden();
  await expect(entries(page)).toHaveCount(1);
  await page.getByRole("link", { name: "Me" }).filter({ visible: true }).click();
  await page.getByRole("button", { name: "Talk to someone" }).click();
  await expect(sheet(page).getByRole("link", { name: "Call Tele-MANAS: 14416" })).toBeVisible();
});
