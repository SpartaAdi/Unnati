import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ANNA, BEN, openTestDb, SERVICE, type TestDb } from "./harness";

let db: TestDb;
beforeAll(async () => {
  db = await openTestDb();
});
beforeEach(() => db.clear());
afterAll(() => db.close());

const PHONE = "https://web.push.apple.com/phone";
const MAC = "https://fcm.googleapis.com/fcm/send/mac";
const DAY = "2026-12-21";

const call = async <T = unknown>(user: string | null, name: string, args: unknown[] = []) =>
  (await db.as(user).query<{ r: T }>(`select public.${name}(${args.map((_, i) => `$${i + 1}`)}) as r`, args))[0].r;
const save = (user: string | null, endpoint: string) =>
  call(user, "save_device", [endpoint, "p256", "auth", "https://unnati.example", "iPhone"]);
interface Facts {
  user_id: string;
  last_wrote: string | null;
  closed: string[];
  devices: { endpoint: string }[];
}
const facts = () => call<Facts[]>(SERVICE, "reminder_facts");
const add = (table: string, user: string, row: Record<string, unknown>) => {
  const all: Record<string, unknown> = { id: crypto.randomUUID(), local_date: DAY, ...row };
  const names = Object.keys(all);
  return db
    .as(user)
    .query(`insert into public.${table} (${names}) values (${names.map((_, i) => `$${i + 1}`)})`, Object.values(all));
};

describe("who may do what", () => {
  it.each(["push_devices", "reminder_log"])("%s is closed to everyone", async (table) => {
    await save(ANNA, PHONE);
    for (const user of [ANNA, null, SERVICE]) {
      await expect(db.as(user).query(`select * from public.${table}`)).rejects.toThrow(/permission denied/);
      await expect(db.as(user).query(`delete from public.${table}`)).rejects.toThrow(/permission denied/);
      await expect(db.as(user).query(`insert into public.${table} default values`)).rejects.toThrow(/permission denied/);
    }
  });

  const forPeople: [string, unknown[]][] = [
    ["save_device", [PHONE, "p", "a", "https://unnati.example", "Mac"]],
    ["remove_device", [PHONE]],
    ["push_public_key", []],
  ];
  const forTheSender: [string, unknown[]][] = [
    ["reminder_facts", []],
    ["reminder_keys", ["a", "b"]],
    ["claim_reminder", [ANNA, DAY, 0, 0]],
    ["release_reminder", [ANNA, DAY, 0, 0]],
    ["forget_device", [PHONE]],
  ];
  it.each(forPeople)("%s is for someone signed in", async (name, args) => {
    await expect(call(null, name, args)).rejects.toThrow(/permission denied/);
    await expect(call(SERVICE, name, args)).rejects.toThrow(/permission denied/);
    await expect(call(ANNA, name, args)).resolves.not.toThrow();
  });
  it.each(forTheSender)("%s is for the sender", async (name, args) => {
    await expect(call(null, name, args)).rejects.toThrow(/permission denied/);
    await expect(call(ANNA, name, args)).rejects.toThrow(/permission denied/);
    await expect(call(SERVICE, name, args)).resolves.not.toThrow();
  });
});

describe("devices", () => {
  it("keeps each device once", async () => {
    await save(ANNA, PHONE);
    await save(ANNA, PHONE);
    await save(ANNA, MAC);
    expect((await facts())[0].devices.map((d) => d.endpoint).sort()).toEqual([MAC, PHONE].sort());
  });
  it("says whether the address was still known, so that the app can replace one that was dropped", async () => {
    expect([await save(ANNA, PHONE), await save(ANNA, PHONE)]).toEqual([false, true]);
    await call(SERVICE, "forget_device", [PHONE]);
    expect(await save(ANNA, PHONE)).toBe(false);
    expect(await save(BEN, PHONE)).toBe(false); // someone else's device is not mentioned
  });
  it("belongs to whoever signed in on it last", async () => {
    await save(ANNA, PHONE);
    await save(BEN, PHONE);
    expect((await facts()).map((f) => f.user_id)).toEqual([BEN]);
  });
  it("can be removed only by its owner", async () => {
    await save(ANNA, PHONE);
    await call(BEN, "remove_device", [PHONE]);
    expect(await facts()).toHaveLength(1);
    await call(ANNA, "remove_device", [PHONE]);
    expect(await facts()).toEqual([]);
  });
  it("can be forgotten by the sender", async () => {
    await save(ANNA, PHONE);
    await call(SERVICE, "forget_device", [PHONE]);
    expect(await facts()).toEqual([]);
  });
  it.each([
    "https://example.com/x",
    "http://web.push.apple.com/x",
    "https://web.push.apple.com.example.com/x",
    "https://example.com/web.push.apple.com/",
    "https://evilpush.apple.com/x",
    "https://evilnotify.windows.com/x",
  ])("refuses %s", async (endpoint) => {
    await expect(save(ANNA, endpoint)).rejects.toThrow(/check constraint/);
  });
  it.each([PHONE, MAC, "https://updates.push.services.mozilla.com/wpush/v2/x", "https://wns2-am3p.notify.windows.com/w/?token=x"])("takes %s", async (endpoint) => {
    await expect(save(ANNA, endpoint)).resolves.not.toThrow();
  });
});

describe("what the sender learns", () => {
  it("is times, and never words", async () => {
    await save(ANNA, PHONE);
    await add("mood_checks", ANNA, { note: "zebra", side: "tough", emotion: "zebra", created_at: "2026-12-21T05:00:00Z" });
    await add("mood_checks", ANNA, { note: "zebra", is_private: true, created_at: "2026-12-21T06:00:00Z" });
    await add("evenings", ANNA, { note: "zebra" });
    await add("app_settings", ANNA, {
      memory: "zebra",
      time_zone: "Asia/Singapore",
      slot_times: ["09:30", "13:00", "17:00", "22:00"],
      repeat_minutes: 10,
      repeat_count: 2,
    });
    const [found, ...others] = await facts();
    expect(others).toEqual([]);
    expect(JSON.stringify(found)).not.toMatch(/zebra|tough|private/);
    expect({ ...found, last_wrote: new Date(found.last_wrote!).toISOString() }).toEqual({
      user_id: ANNA,
      time_zone: "Asia/Singapore",
      slot_times: ["09:30", "13:00", "17:00", "22:00"],
      repeat_minutes: 10,
      repeat_count: 2,
      last_wrote: "2026-12-21T06:00:00.000Z",
      closed: [DAY],
      practices: [],
      devices: [{ endpoint: PHONE, p256dh: "p256", auth: "auth" }],
    });
  });
  it("works for someone who has saved nothing yet", async () => {
    await save(ANNA, PHONE);
    expect((await facts())[0]).toMatchObject({ user_id: ANNA, time_zone: null, slot_times: null, last_wrote: null, closed: [] });
  });
  it("leaves out people without a device", async () => {
    await add("mood_checks", ANNA, { note: "one" });
    expect(await facts()).toEqual([]);
  });
  it("does not count what he deleted, or an evening he took back", async () => {
    await save(ANNA, PHONE);
    await add("mood_checks", ANNA, { created_at: "2026-12-21T05:00:00Z", deleted_at: "2026-12-21T05:01:00Z" });
    await add("evenings", ANNA, { deleted_at: "2026-12-21T05:01:00Z" });
    expect((await facts())[0]).toMatchObject({ last_wrote: null, closed: [] });
  });
  it("is not fooled by a device whose clock runs ahead", async () => {
    await save(ANNA, PHONE);
    await add("mood_checks", ANNA, { note: "one", created_at: "2026-12-21T05:00:00Z" });
    await add("mood_checks", ANNA, { note: "two", created_at: new Date(Date.now() + 86_400_000).toISOString() });
    expect(new Date((await facts())[0].last_wrote!).toISOString()).toBe("2026-12-21T05:00:00.000Z");
  });
});

describe("sending once", () => {
  const claim = (slot = 0, attempt = 0, user = ANNA) => call<boolean>(SERVICE, "claim_reminder", [user, DAY, slot, attempt]);
  it("lets only the first caller send", async () => {
    expect([await claim(), await claim()]).toEqual([true, false]);
    expect([await claim(1), await claim(0, 1), await claim(0, 0, BEN)]).toEqual([true, true, true]);
  });
  it("does not bring a check-in back later that day, not even its repeat", async () => {
    await claim(1);
    await db.exec("update public.reminder_log set sent_at = now() - interval '59 minutes'");
    expect(await claim(1, 1)).toBe(true); // the latest a repeat can be
    await db.exec("update public.reminder_log set sent_at = now() - interval '61 minutes'");
    expect([await claim(1, 2), await claim(2)]).toEqual([false, true]);
  });
  it("can be undone when nobody got it", async () => {
    await claim();
    await call(SERVICE, "release_reminder", [ANNA, DAY, 0, 0]);
    expect(await claim()).toBe(true);
  });
  it("knows only four slots and three attempts", async () => {
    await expect(claim(4)).rejects.toThrow(/check constraint/);
    await expect(claim(0, 3)).rejects.toThrow(/check constraint/);
  });
});

describe("keys", () => {
  it("are made once and stay the same", async () => {
    const fresh = await openTestDb();
    const ask = async (user: string, sql: string) => (await fresh.as(user).query<{ r: unknown }>(`select ${sql} as r`))[0].r;
    expect(await ask(ANNA, "public.push_public_key()")).toBeNull();
    const before = (await ask(SERVICE, "public.reminder_keys(null, null)")) as Record<string, string | null>;
    expect(before).toMatchObject({ public: null, private: null });
    expect(before.call).toMatch(/^[0-9a-f-]{72}$/);
    expect(await ask(SERVICE, "public.reminder_keys('one', 'secret one')")).toEqual({ call: before.call, public: "one", private: "secret one" });
    expect(await ask(SERVICE, "public.reminder_keys('two', 'secret two')")).toEqual({ call: before.call, public: "one", private: "secret one" });
    expect(await ask(ANNA, "public.push_public_key()")).toBe("one");
    await fresh.close();
  });
});

describe("settings", () => {
  it.each([
    { slot_times: ["10:00", "14:00", "18:00"] },
    { repeat_minutes: 7 },
    { repeat_count: 3 },
    { repeat_minutes: 5, deleted_at: "2026-12-21T05:01:00Z" },
  ])("refuses %o", async (row) => {
    await expect(add("app_settings", ANNA, row)).rejects.toThrow(/check constraint/);
  });
});
