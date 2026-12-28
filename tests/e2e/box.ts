import type { Page } from "@playwright/test";
import { expect } from "./test";

export const WRITE = "Say it your way, or just tap how it feels.";
/** The dialog in front. A page of Growth can open another one over it. */
export const sheet = (page: Page) => page.getByRole("dialog").last();
export const box = (page: Page) => sheet(page).getByLabel(WRITE);
export const plus = (page: Page) => page.getByRole("button", { name: "Write", exact: true }).filter({ visible: true });
export const title = (page: Page) => sheet(page).getByRole("heading", { level: 2 });
export const tap = (page: Page, name: string | RegExp) =>
  sheet(page).getByRole("button", { name, exact: typeof name === "string" }).click();
export const pick = (page: Page, name: string) => sheet(page).getByRole("radio", { name, exact: true }).click({ force: true });
export const entries = (page: Page) => page.getByRole("list", { name: "Today so far" }).getByRole("listitem");
export const openOnes = (page: Page) => page.getByRole("list", { name: "Still open" }).getByRole("listitem");

/** A box closes a moment after the key. Whoever taps + in that very moment, as only a test can, sees the new one close. */
export async function escape(page: Page) {
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog button:not([aria-label='Close'])")).toHaveCount(0);
}

/** Opens one of the pages behind Growth. */
export async function look(page: Page, name: string) {
  await page.getByRole("region", { name: "Look closer" }).getByRole("button", { name }).click();
  await expect(title(page)).toHaveText(name);
  return page.getByRole("dialog", { name });
}
export const row = (page: Page, name: string) => page.getByRole("region", { name: "Look closer" }).getByRole("button", { name });

/** Opens the box, writes, and saves with how it felt. */
export async function say(page: Page, text: string, felt: "Good" | "Tough" = "Tough") {
  await plus(page).click();
  await box(page).fill(text);
  await tap(page, felt);
}
/** Writes something good. The box closes by itself. */
export async function note(page: Page, text: string) {
  await say(page, text, "Good");
  await expect(sheet(page)).toBeHidden();
}
/** How many rows of a table this device has saved. */
export const onDevice = (page: Page, table: string) =>
  page.evaluate(async (table) => {
    const [{ name }] = (await indexedDB.databases()).filter((d) => d.name?.startsWith("unnati-"));
    const db = await new Promise<IDBDatabase>((done, failed) => {
      const request = indexedDB.open(name!);
      request.onsuccess = () => done(request.result);
      request.onerror = () => failed(request.error);
    });
    const keys = await new Promise<IDBValidKey[]>((done) => {
      const request = db.transaction("records").objectStore("records").getAllKeys();
      request.onsuccess = () => done(request.result);
    });
    db.close();
    return keys.filter((key) => (key as string[])[0] === table).length;
  }, table);
/** The app syncs when it comes back to the front. */
export const comeBack = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event("focus")));
