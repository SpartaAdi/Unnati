import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CONTENT_FIELDS, type RecordOf } from "@/lib/records";
import { clearLeftovers, dayId, openStore, StorageUnavailable, type LocalStore } from "@/lib/store/local-store";

const NOON = Date.parse("2026-12-22T06:30:00.000Z");
let clock = NOON;
const now = () => new Date(clock);
let user = "";
const opened: LocalStore[] = [];
const open = async (id = user) => {
  const store = await openStore(id, now);
  opened.push(store);
  return store;
};

beforeEach(() => {
  clock = NOON;
  user = crypto.randomUUID();
});
afterEach(async () => {
  vi.restoreAllMocks();
  opened.splice(0).forEach((s) => s.close());
});

const at = (ms: number) => new Date(NOON + ms).toISOString();
const remote = (over: Partial<RecordOf<"good_things">>): RecordOf<"good_things"> => ({
  id: crypto.randomUUID(),
  local_date: "2026-12-22",
  created_at: at(0),
  updated_at: at(0),
  deleted_at: null,
  note: "from the server",
  ...over,
});

describe("put", () => {
  it("fills in the id, times and date", async () => {
    const store = await open();
    const r = await store.put("good_things", { note: "tea" });
    expect(r).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      local_date: "2026-12-22",
      created_at: at(0),
      updated_at: at(0),
      deleted_at: null,
      note: "tea",
    });
    expect(store.all("good_things")).toEqual([r]);
    expect((await open()).all("good_things")).toEqual([r]);
  });

  it("leaves unanswered fields empty rather than missing", async () => {
    const r = await (await open()).put("mood_checks", { side: "good" });
    expect(Object.keys(r)).toEqual(expect.arrayContaining(CONTENT_FIELDS.mood_checks));
    expect(r.note).toBeNull();
  });

  it("dates an entry in India by default, or in the chosen zone", async () => {
    const store = await open();
    clock = Date.parse("2026-12-22T18:40:00.000Z"); // 00:10 on the 23rd in India
    expect((await store.put("good_things", { note: "a" })).local_date).toBe("2026-12-23");
    await store.put("app_settings", { time_zone: "Europe/London" });
    expect((await store.put("good_things", { note: "b" })).local_date).toBe("2026-12-22");
  });

  it("keeps the original date and creation time on later edits", async () => {
    const store = await open();
    const first = await store.put("good_things", { note: "a" });
    clock += 3 * 86_400_000;
    const second = await store.put("good_things", { id: first.id, note: "b", local_date: "2020-01-01" });
    expect(second).toEqual({ ...first, note: "b", updated_at: now().toISOString() });
    expect(store.all("good_things")).toHaveLength(1);
  });
  it("changes the day of a saved entry only for a page from his journal", async () => {
    const store = await open();
    const entry = await store.put("mood_checks", { note: "a", source: "check", local_date: "2026-12-20" });
    expect((await store.put("mood_checks", { id: entry.id, local_date: "2026-12-18" })).local_date).toBe("2026-12-20");
    const page = await store.put("mood_checks", { note: "b", source: "journal", local_date: "2026-12-20" });
    const moved = await store.put("mood_checks", { id: page.id, local_date: "2026-12-18" });
    expect(moved).toMatchObject({ local_date: "2026-12-18", created_at: page.created_at, note: "b" });
    expect((await store.put("mood_checks", { id: page.id, note: "c" })).local_date).toBe("2026-12-18");
  });

  it("changes only the fields it is given", async () => {
    const store = await open();
    const { id } = await store.put("mood_checks", { side: "tough", note: "long day" });
    expect(await store.put("mood_checks", { id, emotion: "Drained" })).toMatchObject({
      side: "tough",
      note: "long day",
      emotion: "Drained",
    });
  });

  it("saves the entry and its place in the queue together or not at all", async () => {
    const store = await open();
    const real = IDBObjectStore.prototype.put;
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (this: IDBObjectStore, ...args) {
      if (this.name === "outbox") throw new DOMException("full", "QuotaExceededError");
      return real.apply(this, args);
    });
    await expect(store.put("good_things", { note: "a" })).rejects.toThrow("full");
    vi.restoreAllMocks();
    expect(store.all("good_things")).toEqual([]);
    expect(await store.outbox()).toEqual([]);
    expect((await open()).all("good_things")).toEqual([]);
  });

  it("moves updated_at forward even if the clock goes back", async () => {
    const store = await open();
    const a = await store.put("good_things", { note: "a" });
    clock -= 3_600_000;
    const b = await store.put("good_things", { id: a.id, note: "b" });
    const c = await store.put("good_things", { id: a.id, note: "c" });
    expect([a.updated_at, b.updated_at, c.updated_at]).toEqual([at(0), at(1), at(2)]);
  });

  it("carries on when iOS drops the storage connection", async () => {
    const store = await open();
    vi.spyOn(IDBDatabase.prototype, "transaction").mockImplementationOnce(() => {
      throw new DOMException("connection lost", "InvalidStateError");
    });
    await store.put("good_things", { note: "still here" });
    expect((await open()).all("good_things")).toMatchObject([{ note: "still here" }]);
  });
});

describe("queue", () => {
  it("holds one entry with the latest text after several edits", async () => {
    const store = await open();
    const { id } = await store.put("good_things", { note: "a" });
    await store.put("good_things", { id, note: "b" });
    const last = await store.put("good_things", { id, note: "c" });
    expect(await store.outbox()).toEqual([{ table: "good_things", record: last }]);
  });

  it("takes the server's version once it is sent", async () => {
    const store = await open();
    const sent = await store.put("good_things", { note: "a" });
    const stored = { ...sent, updated_at: "2026-12-22T06:29:00+00:00", user_id: user, synced_at: at(0) };
    await store.ack("good_things", sent.id, sent.updated_at, stored);
    expect(await store.outbox()).toEqual([]);
    expect(store.all("good_things")).toEqual([{ ...sent, updated_at: at(-60_000) }]);
  });

  it("still sends an edit made while the last one was being sent", async () => {
    const store = await open();
    const sent = await store.put("good_things", { note: "a" });
    clock += 10;
    const later = await store.put("good_things", { id: sent.id, note: "b" });
    await store.ack("good_things", sent.id, sent.updated_at, sent);
    expect(await store.outbox()).toEqual([{ table: "good_things", record: later }]);
    expect(store.all("good_things")).toEqual([later]);
  });

  it("accepts a delete from the server even over an edit made meanwhile", async () => {
    const store = await open();
    const sent = await store.put("good_things", { note: "a" });
    clock += 10;
    await store.put("good_things", { id: sent.id, note: "b" });
    await store.ack("good_things", sent.id, sent.updated_at, { ...sent, note: null, deleted_at: at(0) });
    expect(await store.outbox()).toEqual([]);
    expect(store.all("good_things")).toEqual([]);
  });

  it("remembers how far each table has been read", async () => {
    const store = await open();
    expect(await store.cursor("wins")).toBeNull();
    await store.setCursor("wins", at(5));
    expect(await (await open()).cursor("wins")).toBe(at(5));
    expect(await store.cursor("evenings")).toBeNull();
  });
});

describe("changes from the server", () => {
  it("adds new rows without queuing them", async () => {
    const store = await open();
    const row = remote({});
    await store.applyRemote("good_things", [row]);
    expect(store.all("good_things")).toEqual([row]);
    expect(await store.outbox()).toEqual([]);
  });

  it("takes a newer version and drops the waiting older edit", async () => {
    const store = await open();
    const mine = await store.put("good_things", { note: "mine" });
    // Same moment written the way Postgres writes it: must be compared as time, not text.
    await store.applyRemote("good_things", [remote({ id: mine.id, updated_at: "2026-12-22T12:00:01+05:30" })]);
    expect(store.all("good_things")).toMatchObject([{ note: "from the server", updated_at: at(1000) }]);
    expect(await store.outbox()).toEqual([]);
  });

  it("ignores an older version", async () => {
    const store = await open();
    const mine = await store.put("good_things", { note: "mine" });
    await store.applyRemote("good_things", [remote({ id: mine.id, updated_at: at(-1) })]);
    expect(store.all("good_things")).toEqual([mine]);
    expect(await store.outbox()).toHaveLength(1);
  });

  it("lets a delete beat a newer edit made here", async () => {
    const store = await open();
    const mine = await store.put("good_things", { note: "mine" });
    await store.applyRemote("good_things", [
      remote({ id: mine.id, note: null, updated_at: at(-1), deleted_at: at(-1) }),
    ]);
    expect(store.all("good_things")).toEqual([]);
    expect(await store.outbox()).toEqual([]);
  });

  it("never brings back something deleted here", async () => {
    const store = await open();
    const mine = await store.put("good_things", { note: "mine" });
    await store.remove("good_things", mine.id);
    await store.applyRemote("good_things", [remote({ id: mine.id, updated_at: at(99_000) })]);
    expect(store.all("good_things")).toEqual([]);
    expect(await store.outbox()).toHaveLength(1);
  });
});

describe("remove", () => {
  it("blanks every field, hides the entry and queues it", async () => {
    const store = await open();
    const { id } = await store.put("situations", { note: "x", fact: "y", status: "open", is_private: true });
    clock += 5;
    await store.remove("situations", id);
    expect(store.all("situations")).toEqual([]);
    const [{ record }] = await store.outbox();
    expect(record).toMatchObject({ id, deleted_at: at(5), updated_at: at(5) });
    for (const f of CONTENT_FIELDS.situations) expect(record).toHaveProperty(f, null);
  });

  it("cannot be undone by a later edit", async () => {
    const store = await open();
    const { id } = await store.put("good_things", { note: "x" });
    await store.remove("good_things", id);
    await expect(store.put("good_things", { id, note: "y" })).rejects.toThrow(/deleted/);
    expect(store.all("good_things")).toEqual([]);
  });
});

describe("listening", () => {
  it("returns the same list until something changes", async () => {
    const store = await open();
    await store.put("good_things", { note: "a" });
    const before = store.all("good_things");
    expect(store.all("good_things")).toBe(before);
    await store.put("wins", { note: "b" });
    expect(store.all("good_things")).toBe(before);
    await store.put("good_things", { note: "c" });
    expect(store.all("good_things")).not.toBe(before);
  });

  it("shows a change made in another tab", async () => {
    const [a, b] = [await open(), await open()];
    const heard = new Promise<void>((resolve) => b.subscribe(resolve));
    const saved = await a.put("good_things", { note: "from the other tab" });
    await heard;
    expect(b.all("good_things")).toEqual([saved]);
  });

  it("stops telling someone who left", async () => {
    const store = await open();
    const fn = vi.fn();
    const stop = store.subscribe(fn);
    await store.put("good_things", { note: "a" });
    stop();
    await store.put("good_things", { note: "b" });
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe("the database", () => {
  it("is separate for each person and gone after destroy", async () => {
    const store = await open();
    await store.put("good_things", { note: "a" });
    expect((await open(crypto.randomUUID())).all("good_things")).toEqual([]);
    const other = await open(); // another tab must not block it
    await store.destroy();
    other.close();
    expect((await open()).all("good_things")).toEqual([]);
  });

  it("is not brought back by another tab after signing out", async () => {
    const [store, otherTab] = [await open(), await open()];
    await store.destroy();
    await expect(otherTab.put("good_things", { note: "late" })).rejects.toThrow();
    expect((await indexedDB.databases()).map((d) => d.name)).not.toContain(`unnati-${user}`);
  });

  it("clears what a tab left behind that was just opening, but nothing that was never sent", async () => {
    const [ids, note] = [[crypto.randomUUID(), crypto.randomUUID()], { note: "offline" }];
    const [left, unsent] = [await open(ids[0]), await open(ids[1])];
    await left.applyRemote("good_things", [remote({})]);
    await unsent.put("good_things", note);
    [left, unsent].forEach((store) => store.close());
    await clearLeftovers();
    const names = (await indexedDB.databases()).map((d) => d.name);
    expect(names).not.toContain(`unnati-${ids[0]}`);
    expect((await open(ids[1])).all("good_things")).toMatchObject([note]);
  });

  it("says so when the browser has no storage", async () => {
    vi.spyOn(indexedDB, "open").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    await expect(openStore(user)).rejects.toBeInstanceOf(StorageUnavailable);
  });
});

describe("dayId", () => {
  it("is the same everywhere for one person, table and day", async () => {
    const id = await dayId(user, "evenings", "2026-12-22");
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(await dayId(user, "evenings", "2026-12-22")).toBe(id);
    const others = await Promise.all([
      dayId(user, "evenings", "2026-12-23"),
      dayId(user, "daily_cards", "2026-12-22"),
      dayId(crypto.randomUUID(), "evenings", "2026-12-22"),
    ]);
    expect(new Set([id, ...others]).size).toBe(4);
  });
});
