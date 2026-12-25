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
  await expect(add(ANNA, { feared: "x".repeat(15_001) })).rejects.toThrow(/check constraint/);
});

it("a delete that leaves other words behind is still refused", async () => {
  await expect(add(ANNA, { outcome: "zebra", deleted_at: "2026-12-24T06:00:00Z" })).rejects.toThrow(/deleted_is_empty/);
});

it("a delete from a device that does not know the two columns yet takes the fear along", async () => {
  const id = crypto.randomUUID();
  await add(ANNA, { id, note: "x", status: "closed", feared: "zebra", came_true: "no", updated_at: "2026-12-24T05:00:00Z" });
  await db
    .as(ANNA)
    .query("update public.situations set note = null, status = null, deleted_at = $2, updated_at = $2 where id = $1", [id, "2026-12-24T06:00:00Z"]);
  expect(await db.as(ANNA).query("select feared, came_true, deleted_at is not null gone from public.situations")).toEqual([
    { feared: null, came_true: null, gone: true },
  ]);
});
