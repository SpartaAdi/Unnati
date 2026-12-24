import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { ANNA, BEN, openTestDb, type TestDb } from "./harness";

let db: TestDb;
beforeAll(async () => {
  db = await openTestDb();
});
beforeEach(() => db.clear());
afterAll(() => db.close());

const add = (user: string, row: Record<string, unknown>) => {
  const all: Record<string, unknown> = { id: crypto.randomUUID(), local_date: "2026-12-24", ...row };
  const names = Object.keys(all);
  return db
    .as(user)
    .query(`insert into public.situations (${names}) values (${names.map((_, i) => `$${i + 1}`)})`, Object.values(all));
};

it("keeps a fear and how it went, for its owner only", async () => {
  for (const came_true of ["no", "partly", "yes"]) await add(ANNA, { feared: "zebra", came_true });
  expect(await db.as(ANNA).query("select 1 from public.situations where feared = 'zebra'")).toHaveLength(3);
  expect(await db.as(BEN).query("select 1 from public.situations")).toEqual([]);
});

it("takes no other answer and no endless text", async () => {
  await expect(add(ANNA, { came_true: "maybe" })).rejects.toThrow(/check constraint/);
  await expect(add(ANNA, { feared: "x".repeat(1501) })).rejects.toThrow(/check constraint/);
});

it.each([{ feared: "zebra" }, { came_true: "no" }, { outcome: "zebra" }])("a delete leaves nothing behind of %o", async (row) => {
  await expect(add(ANNA, { ...row, deleted_at: "2026-12-24T06:00:00Z" })).rejects.toThrow(/deleted_is_empty/);
});
