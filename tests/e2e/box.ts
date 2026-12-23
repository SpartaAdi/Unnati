import type { Page } from "@playwright/test";
import { expect } from "./test";

export const WRITE = "Good, hard or unfinished. Say it your way.";
export const sheet = (page: Page) => page.getByRole("dialog");
export const box = (page: Page) => sheet(page).getByLabel(WRITE);
export const plus = (page: Page) => page.getByRole("button", { name: "Write", exact: true }).filter({ visible: true });
export const title = (page: Page) => sheet(page).getByRole("heading", { level: 2 });
export const tap = (page: Page, name: string | RegExp) =>
  sheet(page).getByRole("button", { name, exact: typeof name === "string" }).click();
export const pick = (page: Page, name: string) => sheet(page).getByRole("radio", { name, exact: true }).check({ force: true });
export const entries = (page: Page) => page.getByRole("list", { name: "Today so far" }).getByRole("listitem");
export const openOnes = (page: Page) => page.getByRole("list", { name: "Still open" }).getByRole("listitem");

/** Opens the box, writes, and taps Done. */
export async function say(page: Page, text: string) {
  await plus(page).click();
  await box(page).fill(text);
  await tap(page, "Done");
}
/** Writes something good and closes the box again. */
export async function note(page: Page, text: string) {
  await say(page, text);
  await expect(title(page)).toHaveText("Good to hear.");
  await tap(page, "Close");
  await expect(sheet(page)).toBeHidden();
}
/** The app syncs when it comes back to the front. */
export const comeBack = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event("focus")));
