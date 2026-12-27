import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { ANNA, BEN, openTestDb, type TestDb } from "./harness";

let db: TestDb;
beforeAll(async () => {
  db = await openTestDb();
});
beforeEach(() => db.clear());
afterAll(() => db.close());

const count = (user: string | null, micros: number, day = "2026-12-28", ai = "claude") =>
  db.as(user).query("select public.add_ai_use($1, $2, $3)", [day, ai, micros]);
const uses = (user: string) =>
  db.as(user).query<{ local_date: string; ai: string; micros: number; updated_at: string; synced_at: string }>(
    "select local_date, ai, micros, updated_at, synced_at from public.ai_use order by local_date, ai",
  );
const settings = (user: string, row: Record<string, unknown>) => {
  const all: Record<string, unknown> = { id: crypto.randomUUID(), local_date: "2026-12-28", ...row };
  const names = Object.keys(all);
  return db
    .as(user)
    .query(`insert into public.app_settings (${names}) values (${names.map((_, i) => `$${i + 1}`)})`, Object.values(all));
};

it("adds up what one day cost, for each AI", async () => {
  await count(ANNA, 12_000);
  await count(ANNA, 500);
  await count(ANNA, 7, "2026-12-29");
  await count(ANNA, 3, "2026-12-28", "gemini");
  expect((await uses(ANNA)).map((u) => [u.local_date, u.ai, Number(u.micros)])).toEqual([
    ["2026-12-28", "claude", 12_500],
    ["2026-12-28", "gemini", 3],
    ["2026-12-29", "claude", 7],
  ]);
});

it("counts many at once, and the other device hears of each", async () => {
  await count(ANNA, 1);
  const [before] = await uses(ANNA);
  await Promise.all(Array.from({ length: 20 }, () => count(ANNA, 1)));
  const [after] = await uses(ANNA);
  expect(Number(after.micros)).toBe(21);
  expect(Date.parse(after.updated_at)).toBeGreaterThan(Date.parse(before.updated_at));
  expect(after.synced_at > before.synced_at).toBe(true);
});

it("belongs to one person", async () => {
  await count(ANNA, 5);
  await count(BEN, 9);
  expect((await uses(ANNA)).map((u) => Number(u.micros))).toEqual([5]);
  expect((await uses(BEN)).map((u) => Number(u.micros))).toEqual([9]);
  await expect(count(null, 5)).rejects.toThrow(/permission denied/);
});

it("takes no other AI and nothing below zero", async () => {
  await expect(count(ANNA, 1, "2026-12-28", "someone")).rejects.toThrow(/check constraint/);
  await expect(count(ANNA, -1)).rejects.toThrow(/check constraint/);
  await count(ANNA, 5);
  await expect(count(ANNA, -1)).rejects.toThrow(/below zero|check constraint/);
});

it("keeps who answers, the credit, closed notices and a long text about him", async () => {
  await settings(ANNA, { ai: { who: "claude" }, credit: { amount: 100, day: 21 }, closed: ["90:2026-12-21"], memory: "ज".repeat(15_000) });
  expect(await db.as(ANNA).query("select ai, credit, closed from public.app_settings")).toEqual([
    { ai: { who: "claude" }, credit: { amount: 100, day: 21 }, closed: ["90:2026-12-21"] },
  ]);
  await expect(settings(ANNA, { memory: "x".repeat(15_001) })).rejects.toThrow(/check constraint/);
  await expect(settings(ANNA, { closed: Array.from({ length: 21 }, () => "x") })).rejects.toThrow(/check constraint/);
});

it("a deleted row of settings holds none of it", async () => {
  for (const left of [{ ai: { who: "claude" } }, { credit: { amount: 1, day: 1 } }, { closed: ["x"] }])
    await expect(settings(ANNA, { ...left, deleted_at: "2026-12-28T06:00:00Z" })).rejects.toThrow(/deleted_is_empty/);
});
