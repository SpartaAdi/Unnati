import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CONTENT_FIELDS, TABLES, type TableName } from "@/lib/records";
import { ANNA, BEN, openTestDb, type TestDb } from "./harness";

let db: TestDb;
beforeAll(async () => {
  db = await openTestDb();
});
afterAll(() => db.close());

/** One content column per table, with two values that are both allowed. */
const SAMPLE: Record<TableName, [string, unknown, unknown]> = {
  app_settings: ["time_zone", "Asia/Kolkata", "Asia/Singapore"],
  profiles: ["summary", "one", "two"],
  sprints: ["result", "one", "two"],
  mood_checks: ["note", "one", "two"],
  situations: ["note", "one", "two"],
  good_things: ["note", "one", "two"],
  evenings: ["note", "one", "two"],
  daily_cards: ["focus", "one", "two"],
  wins: ["note", "one", "two"],
  activities: ["activity", "walk", "write"],
  ai_use: ["micros", 1, 2],
  talk: ["answer", "one", "two"],
  facts: ["line", "one", "two"],
  traits: ["answers", [1, 2], [3, 4]],
  proofs: ["level", 1, 2],
};
const T1 = "2026-12-22T10:00:00.000Z";
const T2 = "2026-12-22T11:00:00.000Z";
const T3 = "2026-12-22T12:00:00.000Z";

const upsert = (table: TableName, user: string | null, row: Record<string, unknown>) => {
  const all: Record<string, unknown> = { local_date: "2026-12-22", created_at: T1, updated_at: T1, ...row };
  const names = Object.keys(all);
  return db.as(user).query(
    `insert into public.${table} (${names}) values (${names.map((_, i) => `$${i + 1}`)})
     on conflict (id) do update set ${names.map((n) => `${n} = excluded.${n}`)} returning *`,
    Object.values(all),
  );
};
const read = async (table: TableName, id: string, user = ANNA) =>
  (await db.as(user).query(`select * from public.${table} where id = $1`, [id]))[0];
const blank = (table: TableName) => Object.fromEntries(CONTENT_FIELDS[table].map((f) => [f, null]));

describe.each(TABLES)("%s", (table) => {
  const [field, one, two] = SAMPLE[table];

  it("belongs to one person", async () => {
    const id = crypto.randomUUID();
    await upsert(table, ANNA, { id, [field]: one });
    expect(await read(table, id)).toMatchObject({ user_id: ANNA, [field]: one });
    expect(await read(table, id, BEN)).toBeUndefined();
    await expect(upsert(table, BEN, { id, [field]: two, updated_at: T2 })).rejects.toThrow(/row-level security/);
    expect(await db.as(BEN).query(`update public.${table} set ${field} = $1 returning id`, [two])).toEqual([]);
    await expect(db.as(null).query(`select * from public.${table}`)).rejects.toThrow(/permission denied/);
    await expect(db.as(null).query(`insert into public.${table} default values`)).rejects.toThrow(/permission denied/);
    await expect(db.as(ANNA).query(`delete from public.${table}`)).rejects.toThrow(/permission denied/);
    await expect(db.as(ANNA).query(`truncate public.${table}`)).rejects.toThrow(/permission denied/);
    expect(await read(table, id)).toMatchObject({ [field]: one });
  });

  it("cannot be written in someone else's name", async () => {
    const id = crypto.randomUUID();
    await expect(upsert(table, BEN, { id, user_id: ANNA, [field]: one })).rejects.toThrow(/row-level security/);
    await upsert(table, ANNA, { id, [field]: one });
    await db.as(ANNA).query(`update public.${table} set user_id = $1, ${field} = $2, updated_at = $3 where id = $4`, [
      BEN,
      two,
      T2,
      id,
    ]);
    expect(await read(table, id)).toMatchObject({ user_id: ANNA, [field]: two });
  });

  it("keeps the newest edit", async () => {
    const id = crypto.randomUUID();
    await upsert(table, ANNA, { id, [field]: one, updated_at: T2 });
    expect(await upsert(table, ANNA, { id, [field]: two, updated_at: T1 })).toEqual([]);
    expect(await upsert(table, ANNA, { id, [field]: two, updated_at: T2 })).toEqual([]);
    expect(await read(table, id)).toMatchObject({ [field]: one, updated_at: T2 });
    expect(await upsert(table, ANNA, { id, [field]: two, updated_at: T3, created_at: T3 })).toHaveLength(1);
    expect(await read(table, id)).toMatchObject({ [field]: two, updated_at: T3, created_at: T1 });
  });

  it("treats a delete as final and empty", async () => {
    const id = crypto.randomUUID();
    await upsert(table, ANNA, { id, [field]: one });
    await expect(upsert(table, ANNA, { id, [field]: one, updated_at: T2, deleted_at: T2 })).rejects.toThrow(
      /check constraint/,
    );
    await upsert(table, ANNA, { id, ...blank(table), updated_at: T2, deleted_at: T2 });
    expect(await upsert(table, ANNA, { id, [field]: two, updated_at: T3, deleted_at: null })).toEqual([]);
    expect(await read(table, id)).toMatchObject({ [field]: null, deleted_at: T2 });
  });

  it("lets a delete win over a later edit from another device", async () => {
    const id = crypto.randomUUID();
    await upsert(table, ANNA, { id, [field]: one, updated_at: T3 });
    expect(await upsert(table, ANNA, { id, ...blank(table), updated_at: T2, deleted_at: T2 })).toHaveLength(1);
    expect(await read(table, id)).toMatchObject({ [field]: null, deleted_at: T2, updated_at: T3 });
  });

  it("lists every content column, so a delete blanks them all", async () => {
    const id = crypto.randomUUID();
    await upsert(table, ANNA, { id, [field]: one });
    const shared = ["id", "user_id", "local_date", "created_at", "updated_at", "synced_at", "deleted_at"];
    const columns = Object.keys((await read(table, id))!).filter((c) => !shared.includes(c));
    expect([...CONTENT_FIELDS[table]].sort()).toEqual(columns.sort());
  });

  it("does not trust the device's clock", async () => {
    const id = crypto.randomUUID();
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString();
    await upsert(table, ANNA, { id, [field]: one, updated_at: tomorrow, synced_at: T1 });
    const first = (await read(table, id))!;
    expect(Date.parse(first.updated_at as string)).toBeLessThan(Date.now() + 61_000);
    expect(Math.abs(Date.parse(first.synced_at as string) - Date.now())).toBeLessThan(5_000);
  });

  it("moves synced_at forward on every accepted write", async () => {
    const id = crypto.randomUUID();
    const synced = async () =>
      (await db.as(ANNA).query<{ s: string }>(`select synced_at::text s from public.${table} where id = $1`, [id]))[0].s;
    await upsert(table, ANNA, { id, [field]: one });
    const first = await synced();
    await upsert(table, ANNA, { id, [field]: two, updated_at: T2, synced_at: T1 });
    expect((await synced()) > first).toBe(true);
  });
});

describe("limits", () => {
  it.each(["mood_checks", "situations", "good_things", "evenings", "wins"] as const)(
    "%s takes 15,000 characters of any script and no more",
    async (table) => {
      const id = crypto.randomUUID();
      await expect(upsert(table, ANNA, { id, note: "ठ".repeat(15_000) })).resolves.toHaveLength(1);
      await expect(upsert(table, ANNA, { id, note: "a".repeat(15_001), updated_at: T2 })).rejects.toThrow(/check/);
    },
  );
  it.each(["words", "outcome", "feared"])("situations.%s takes as much", async (column) => {
    const id = crypto.randomUUID();
    await expect(upsert("situations", ANNA, { id, [column]: "ठ".repeat(15_000) })).resolves.toHaveLength(1);
    await expect(upsert("situations", ANNA, { id, [column]: "a".repeat(15_001), updated_at: T2 })).rejects.toThrow(/check/);
  });
  it("an entry can be written for an activity, and an activity has only a name", async () => {
    const id = crypto.randomUUID();
    await expect(upsert("mood_checks", ANNA, { id, note: "x", source: "activity" })).resolves.toHaveLength(1);
    await expect(upsert("mood_checks", ANNA, { id: crypto.randomUUID(), source: "zebra" })).rejects.toThrow(/check/);
    for (const activity of ["What he wrote", "", "a".repeat(41)])
      await expect(upsert("activities", ANNA, { id: crypto.randomUUID(), activity }), activity).rejects.toThrow(/check/);
  });
  it("app_settings.memory takes 40,000", async () => {
    const id = crypto.randomUUID();
    await expect(upsert("app_settings", ANNA, { id, memory: "a".repeat(40_001) })).rejects.toThrow(/check/);
  });
  it.each([
    ["mood_checks", "side", ["good", "tough"]],
    ["mood_checks", "source", ["check", "evening", "activity", "journal"]],
    ["situations", "ownership", ["mine", "partly", "not_mine"]],
    ["situations", "choice", ["say", "do", "let_go"]],
    ["situations", "status", ["open", "closed"]],
    ["sprints", "status", ["active", "archived"]],
    ["sprints", "pillar", ["health", "relationships", "career", "money"]],
    ["wins", "source", ["suggested", "manual"]],
  ] as const)("%s.%s takes only the listed words", async (table, column, words) => {
    for (const word of words) {
      await expect(upsert(table, ANNA, { id: crypto.randomUUID(), [column]: word })).resolves.toHaveLength(1);
    }
    await expect(upsert(table, ANNA, { id: crypto.randomUUID(), [column]: "other" })).rejects.toThrow(/check/);
  });
});
