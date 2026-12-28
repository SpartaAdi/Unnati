import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { ANNA, BEN, openTestDb, type TestDb } from "./harness";

let db: TestDb;
beforeAll(async () => {
  db = await openTestDb();
});
beforeEach(() => db.clear());
afterAll(() => db.close());

const add = (table: string, row: Record<string, unknown>, user = ANNA) => {
  const all: Record<string, unknown> = { id: crypto.randomUUID(), local_date: "2026-12-28", ...row };
  const names = Object.keys(all);
  return db
    .as(user)
    .query(`insert into public.${table} (${names}) values (${names.map((_, i) => `$${i + 1}`)}) returning *`, Object.values(all));
};

it("keeps one round of twenty answers, also a half one, for its owner only", async () => {
  const answers = [5, null, 3];
  expect(await add("traits", { answers: JSON.stringify(answers) })).toMatchObject([{ answers }]);
  expect(await db.as(BEN).query("select 1 from public.traits")).toEqual([]);
  await expect(db.as(null).query("select 1 from public.traits")).rejects.toThrow(/permission denied/);
});

it("a proof says which ability, which of five levels and which entry, and holds his no", async () => {
  const mood_check_id = crypto.randomUUID();
  const [row] = await add("proofs", { ability: "calm", level: 3, mood_check_id });
  expect(row).toMatchObject({ ability: "calm", level: 3, mood_check_id, mine: null });
  await add("proofs", { ability: "calm", level: 1, mood_check_id, mine: false });
  for (const level of [0, 6]) await expect(add("proofs", { ability: "calm", level })).rejects.toThrow(/check constraint/);
  await expect(add("proofs", { ability: "Staying calm" })).rejects.toThrow(/check constraint/);
  expect(await db.as(BEN).query("select 1 from public.proofs")).toEqual([]);
});

it("the task of a day was done in full, in small, or not", async () => {
  for (const task_done of ["full", "small", "no"]) await add("daily_cards", { task_done });
  await expect(add("daily_cards", { task_done: "maybe" })).rejects.toThrow(/check constraint/);
});

it.each([
  ["app_settings", "abilities", { calm: { level: 2, since: "2026-12-28" } }],
  ["sprints", "goals", ["calm"]],
  ["daily_cards", "task_done", "small"],
  ["talk", "about", { table: "mood_checks", id: "x", from: 0, to: 4, check: "1a" }],
])("in %s, a delete from a device that does not know %s takes it along", async (table, column, value) => {
  const id = crypto.randomUUID();
  await add(table, { id, [column]: typeof value === "string" ? value : JSON.stringify(value), updated_at: "2026-12-28T05:00:00Z" });
  await db.as(ANNA).query(`update public.${table} set deleted_at = $2, updated_at = $2 where id = $1`, [id, "2026-12-28T06:00:00Z"]);
  expect(await db.as(ANNA).query(`select ${column} as left_over, deleted_at is not null gone from public.${table}`)).toEqual([
    { left_over: null, gone: true },
  ]);
});

it("in a new table, a delete that leaves something behind is refused", async () => {
  await expect(add("traits", { answers: "[1]", deleted_at: "2026-12-28T06:00:00Z" })).rejects.toThrow(/deleted_is_empty/);
  await expect(add("proofs", { level: 2, deleted_at: "2026-12-28T06:00:00Z" })).rejects.toThrow(/deleted_is_empty/);
});
