import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PRACTICE_KEYS } from "@/lib/coach/practice-lines";
import { ANNA, BEN, openTestDb, SERVICE, type TestDb } from "./harness";

let db: TestDb;
beforeAll(async () => {
  db = await openTestDb();
});
beforeEach(() => db.clear());
afterAll(() => db.close());

const add = (table: string, user: string, row: Record<string, unknown>) => {
  const all: Record<string, unknown> = { id: crypto.randomUUID(), local_date: "2026-12-23", ...row };
  const names = Object.keys(all);
  return db
    .as(user)
    .query(`insert into public.${table} (${names}) values (${names.map((_, i) => `$${i + 1}`)})`, Object.values(all));
};
const facts = async (user = SERVICE) =>
  (await db.as(user).query<{ r: Record<string, unknown>[] }>("select public.reminder_facts() r"))[0].r;
const withDevice = () =>
  db
    .as(ANNA)
    .query("select public.save_device('https://web.push.apple.com/phone', 'p256', 'auth', 'https://a.example', 'iPhone')");

describe("the practice of the day", () => {
  it.each(PRACTICE_KEYS)("can be %s", async (practice) => {
    await expect(add("daily_cards", ANNA, { practice })).resolves.not.toThrow();
  });
  it("can't be words of his", async () => {
    await expect(add("daily_cards", ANNA, { practice: "my boss" })).rejects.toThrow(/check constraint/);
  });
});

describe("a delete leaves nothing behind", () => {
  it.each([
    ["daily_cards", { coach: { note: "zebra" } }],
    ["daily_cards", { practice: "walk" }],
    ["daily_cards", { practice_done: false }],
    ["profiles", { week: { noticed: "zebra" } }],
    ["app_settings", { hidden_names: ["zebra"] }],
    ["app_settings", { gemini_since: "2026-12-23T05:00:00Z" }],
    ["app_settings", { gemini_answered_at: "2026-12-23T05:00:00Z" }],
  ])("%s with %o", async (table, row) => {
    await expect(add(table, ANNA, row)).resolves.not.toThrow();
    await expect(add(table, ANNA, { ...row, deleted_at: "2026-12-23T06:00:00Z" })).rejects.toThrow(/deleted_is_empty/);
  });
});

it("keeps the names he hides to himself", async () => {
  await add("app_settings", ANNA, { hidden_names: ["Brightwave"] });
  expect(await db.as(ANNA).query("select hidden_names from public.app_settings")).toEqual([{ hidden_names: ["Brightwave"] }]);
  expect(await db.as(BEN).query("select hidden_names from public.app_settings")).toEqual([]);
  await expect(add("app_settings", ANNA, { hidden_names: Array(201).fill("x") })).rejects.toThrow(/check constraint/);
});

describe("what the sender learns", () => {
  it("is the practice, and never words", async () => {
    await withDevice();
    await add("mood_checks", ANNA, { note: "zebra", side: "tough" });
    await add("daily_cards", ANNA, { practice: "walk", focus: "zebra", coach: { note: "zebra" } });
    const [found] = await facts();
    expect(Object.keys(found).sort()).toEqual([
      "closed",
      "devices",
      "last_wrote",
      "practices",
      "repeat_count",
      "repeat_minutes",
      "slot_times",
      "time_zone",
      "user_id",
    ]);
    expect(found.practices).toEqual([{ date: "2026-12-23", practice: "walk", done: false }]);
    expect(JSON.stringify(found)).not.toMatch(/zebra|tough/);
  });
  it("is the latest three days that have one", async () => {
    await withDevice();
    const days: [string, string | null, boolean | null][] = [
      ["2026-12-19", "walk", true],
      ["2026-12-20", "quiet", true],
      ["2026-12-21", null, null],
      ["2026-12-22", "thank", false],
      ["2026-12-23", "breaths", null],
    ];
    for (const [local_date, practice, practice_done] of days)
      await add("daily_cards", ANNA, { local_date, practice, practice_done });
    await add("daily_cards", BEN, { practice: "door" });
    expect((await facts())[0].practices).toEqual([
      { date: "2026-12-23", practice: "breaths", done: false },
      { date: "2026-12-22", practice: "thank", done: false },
      { date: "2026-12-20", practice: "quiet", done: true },
    ]);
  });
  it("is still only for the sender", async () => {
    await expect(facts(ANNA)).rejects.toThrow(/permission denied/);
  });
});
