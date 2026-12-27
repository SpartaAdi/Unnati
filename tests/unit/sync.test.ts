import "fake-indexeddb/auto";
import { createClient } from "@supabase/supabase-js";
import { openDB } from "idb";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchWithin } from "@/lib/fetch-within";
import type { RecordOf } from "@/lib/records";
import { dayId, openStore, type LocalStore } from "@/lib/store/local-store";
import { createSync, type SyncState } from "@/lib/sync/sync";
import { ANNA, BEN } from "../db/harness";
import { PASSWORD, startFakeSupabase } from "../fake-supabase/server";

let server: Awaited<ReturnType<typeof startFakeSupabase>>;
let devices: { store: LocalStore; stop(): void }[] = [];
beforeAll(async () => {
  server = await startFakeSupabase(0);
});
afterAll(() => server.close());
beforeEach(() => fetch(`${server.url}/__test/reset`, { method: "POST" }));
afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  for (const d of devices) {
    d.stop();
    await d.store.destroy();
  }
  devices = [];
});

/** One phone or Mac: its own storage, its own session, its own clock. */
async function device({ where = crypto.randomUUID() as string, skew = 0, email = "anna@example.com", userId = ANNA, patience = 20_000 } = {}) {
  const memory = new Map<string, string>();
  const client = createClient(server.url, "public-key", {
    global: { fetch: fetchWithin(patience) },
    auth: {
      autoRefreshToken: false,
      storageKey: crypto.randomUUID(),
      storage: {
        getItem: (k) => memory.get(k) ?? null,
        setItem: (k, v) => void memory.set(k, v),
        removeItem: (k) => void memory.delete(k),
      },
    },
  });
  const signIn = async () => {
    const { error } = await client.auth.signInWithPassword({ email, password: PASSWORD });
    if (error) throw error;
  };
  await signIn();
  // Two devices of one person live in one test process, so the database name must differ.
  const real = indexedDB.open;
  const opening = vi
    .spyOn(indexedDB, "open")
    .mockImplementation((n, v) => real.call(indexedDB, where + n, v));
  const store = await openStore(userId, () => new Date(Date.now() + skew));
  opening.mockRestore();
  const states: [SyncState, number][] = [];
  const sync = createSync({ store, client, userId, onState: (...s) => states.push(s) });
  const made = {
    where,
    store,
    sync,
    client,
    signIn,
    states,
    state: () => states.at(-1),
    notes: () => store.all("good_things").map((r) => r.note),
    stop: () => {},
  };
  devices.push(made);
  return made;
}
const DAY = 86_400_000;
const saved = () =>
  server.db.as(ANNA).query<{ id: string; note: string }>("select id, note from good_things");
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

describe("two devices", () => {
  it("shows an entry on the other one after each syncs once", async () => {
    const [phone, mac] = [await device(), await device()];
    await phone.store.put("good_things", { note: "नमस्ते <b>tea</b>" });
    await phone.sync.now();
    await mac.sync.now();
    expect(mac.store.all("good_things")).toEqual(phone.store.all("good_things"));
    expect(mac.notes()).toEqual(["नमस्ते <b>tea</b>"]);
    expect([phone.state(), mac.state()]).toEqual([
      ["synced", 0],
      ["synced", 0],
    ]);
  });

  it("copes with a phone whose clock is a day ahead", async () => {
    const [phone, mac] = [await device({ skew: DAY }), await device({ skew: 2 * 60_000 })];
    const { id } = await phone.store.put("good_things", { note: "phone" });
    await phone.sync.now();
    await mac.sync.now();
    await mac.store.put("good_things", { id, note: "mac, later" });
    await mac.sync.now();
    await phone.sync.now();
    expect(phone.notes()).toEqual(["mac, later"]);
    expect(phone.store.all("good_things")).toEqual(mac.store.all("good_things"));
  });

  it.each([[["phone", "mac"]], [["mac", "phone"]]])(
    "keeps the newer edit when %j sync in turn",
    async (order) => {
      const pair = { phone: await device(), mac: await device() } as Record<
        string,
        Awaited<ReturnType<typeof device>>
      >;
      const { id } = await pair.phone.store.put("good_things", { note: "start" });
      await pair.phone.sync.now();
      await pair.mac.sync.now();
      await pair.phone.store.put("good_things", { id, note: "older" });
      await pause(3);
      await pair.mac.store.put("good_things", { id, note: "newer" });
      for (const who of [...order, ...order]) await pair[who].sync.now();
      expect([pair.phone.notes(), pair.mac.notes()]).toEqual([["newer"], ["newer"]]);
      expect([pair.phone.state(), pair.mac.state()]).toEqual([
        ["synced", 0],
        ["synced", 0],
      ]);
    },
  );

  it.each([[["phone", "mac"]], [["mac", "phone"]]])(
    "lets a delete win when %j sync in turn",
    async (order) => {
      const pair = { phone: await device(), mac: await device() } as Record<
        string,
        Awaited<ReturnType<typeof device>>
      >;
      const { id } = await pair.phone.store.put("good_things", { note: "start" });
      await pair.phone.sync.now();
      await pair.mac.sync.now();
      await pair.mac.store.remove("good_things", id);
      await pause(3);
      await pair.phone.store.put("good_things", { id, note: "edited later" });
      for (const who of [...order, ...order]) await pair[who].sync.now();
      expect([pair.phone.notes(), pair.mac.notes()]).toEqual([[], []]);
      expect(await saved()).toEqual([{ id, note: null }]);
      expect([pair.phone.state(), pair.mac.state()]).toEqual([
        ["synced", 0],
        ["synced", 0],
      ]);
    },
  );
});

describe("a device that comes from an older version of the app", () => {
  const NEW = ["feared", "came_true"];
  /** What the old app would have left on this device: rows without the new fields, read up to now. */
  async function older(from: Awaited<ReturnType<typeof device>>) {
    const db = await openDB(`${from.where}unnati-${ANNA}`);
    for (const key of await db.getAllKeys("records")) {
      const row = await db.get("records", key);
      if ((key as string[])[0] === "situations") for (const field of NEW) delete row[field];
      await db.put("records", row, key);
    }
    for (const key of await db.getAllKeys("meta")) {
      const [name, table] = String(key).split(":");
      const at = await db.get("meta", key);
      await db.delete("meta", key);
      await db.put("meta", at, `${name}:${table}`);
    }
    db.close();
  }
  const feared = (d: Awaited<ReturnType<typeof device>>) => d.store.all("situations").map((s) => s.feared ?? null);

  it("gets what it could not read before", async () => {
    const [phone, mac] = [await device(), await device()];
    await phone.store.put("situations", { feared: "I'll freeze", status: "open" });
    await phone.sync.now();
    await mac.sync.now();
    await older(mac);
    const again = await device({ where: mac.where });
    expect(feared(again)).toEqual([null]);
    await again.sync.now();
    expect(feared(again)).toEqual(["I'll freeze"]);
  });

  it("never empties on the server what it has not read yet", async () => {
    const [phone, mac] = [await device(), await device()];
    const { id } = await phone.store.put("situations", { feared: "I'll freeze", status: "open" });
    await phone.sync.now();
    await mac.sync.now();
    await older(mac);
    const again = await device({ where: mac.where });
    await again.store.put("situations", { id, status: "closed" });
    // Sent in one go with one that has every field.
    await again.store.put("situations", { feared: "Another one", status: "open" });
    await again.sync.now();
    await phone.sync.now();
    for (const d of [phone, again]) expect(feared(d)).toEqual(["I'll freeze", "Another one"]);
    expect(phone.store.all("situations")[0].status).toBe("closed");
  });
});

describe("one row, changed on two devices", () => {
  const SUNDAY = "2026-12-20";
  const drive = { pattern: "unheard" as const, trigger: null, thought: "I failed.", does: null, truer: "I spoke.", origin: null };
  const asked = [{ question: "Whose voice?", answer: "A long answer", at: "2026-12-20T10:00:00.000Z" }];
  /** Both have the same row, and then the phone is offline. */
  async function pair<T extends "app_settings" | "profiles" | "daily_cards" | "talk">(table: T, fields: Partial<RecordOf<T>>) {
    const [phone, mac] = [await device(), await device()];
    const id = await dayId(ANNA, table, SUNDAY);
    await phone.store.put(table, { ...fields, id });
    await phone.sync.now();
    await mac.sync.now();
    await pause(5);
    const both = async () => {
      expect(await phone.sync.now()).toBe("synced");
      expect(await mac.sync.now()).toBe("synced");
      expect(await phone.sync.now()).toBe("synced");
      expect(mac.store.all(table)).toEqual(phone.store.all(table));
      expect(await phone.store.outbox()).toEqual([]);
      return mac.store.all(table)[0];
    };
    return { phone, mac, id, both };
  }
  const YES = "2026-12-19T00:00:00.000Z";

  it("his No stays a No when the other one only moves a reminder", async () => {
    const { phone, mac, id, both } = await pair("app_settings", { gemini_since: YES, gemini_answered_at: YES });
    await mac.store.put("app_settings", { id, gemini_since: null, gemini_answered_at: SUNDAY + "T09:00:00.000Z" });
    await mac.sync.now();
    await pause(5);
    await phone.store.put("app_settings", { id, slot_times: ["10:00", "13:30", "18:00", "21:00"] });
    expect(await both()).toMatchObject({ gemini_since: null, slot_times: ["10:00", "13:30", "18:00", "21:00"] });
  });

  it.each(["No", "Yes"])("his newest answer about Gemini counts as a whole, here the %s", async (last) => {
    const { phone, mac, id, both } = await pair("app_settings", { slot_times: ["10:00", "14:00", "18:00", "21:00"] });
    const say = (store: LocalStore, yes: boolean) => {
      const at = new Date().toISOString();
      return store.put("app_settings", { id, gemini_since: yes ? at : null, gemini_answered_at: at });
    };
    await say(phone.store, last === "No"); // offline, and not sent yet
    await pause(5);
    await say(mac.store, last === "Yes");
    await mac.sync.now();
    expect((await both()).gemini_since !== null).toBe(last === "Yes");
  });

  it("a practice he did is not ticked for another one", async () => {
    const { phone, mac, id, both } = await pair("daily_cards", { local_date: SUNDAY });
    await phone.store.put("daily_cards", { id, practice: "quiet", practice_done: true });
    await pause(5);
    await mac.store.put("daily_cards", { id, practice: "breaths", practice_done: null });
    await mac.sync.now();
    expect(await both()).toMatchObject({ practice: "breaths", practice_done: null });
  });

  it.each(["before", "after"])("an answer is not lost when the other device leaves that question out, %s it", async (when) => {
    const { phone, mac, id, both } = await pair("talk", { kind: "first", n: 1, question: "What helps you?" });
    const leave = () => phone.store.put("talk", { id, skipped: true }); // it has not seen the answer
    if (when === "before") await leave();
    await pause(5);
    await mac.store.put("talk", { id, answer: "My choir" });
    await pause(5);
    if (when === "after") await leave();
    await mac.sync.now();
    expect(await both()).toMatchObject({ answer: "My choir", skipped: true });
  });
  it("the same question, made on a device that has been offline since, takes no answer away", async () => {
    const { phone, mac, both } = await pair("talk", { kind: "first", n: 1, question: "What helps you?" });
    const id = await dayId(ANNA, "talk", "first:What takes most of your energy?");
    const ask = { id, kind: "first" as const, question: "What takes most of your energy?" };
    await mac.store.put("talk", { ...ask, n: 3 });
    await mac.store.put("talk", { id, answer: "The commute" });
    await mac.sync.now();
    await pause(5);
    await phone.store.put("talk", { ...ask, n: 2 });
    await both();
    expect(mac.store.all("talk").find((t) => t.id === id)).toMatchObject({ answer: "The commute" });
  });

  it("gives up on a change the server keeps refusing, until the next round", async () => {
    const { phone, id } = await pair("daily_cards", { local_date: SUNDAY, focus: "Old" });
    await phone.store.put("daily_cards", { id, focus: "New" });
    const real = globalThis.fetch;
    let sent = 0;
    const refusing = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if (init?.method !== "PATCH") return real(input, init);
      if (++sent > 5) throw new Error("again and again");
      return Response.json([]);
    });
    expect(await phone.sync.now()).toBe("error");
    expect(sent).toBe(1);
    refusing.mockRestore();
    expect(await phone.sync.now()).toBe("synced");
    expect(phone.store.all("daily_cards")).toMatchObject([{ focus: "New" }]);
  });

  it.each(["phone first", "mac first"])("his answer and his Not me both stay, %s", async (order) => {
    const { phone, mac, id, both } = await pair("profiles", { local_date: SUNDAY, beliefs: [drive] });
    const answer = () => phone.store.put("profiles", { id, interview: asked });
    const notMe = () => mac.store.put("profiles", { id, beliefs: [{ ...drive, mine: false }] });
    for (const say of order === "phone first" ? [answer, notMe] : [notMe, answer]) {
      await say();
      await pause(5);
    }
    await mac.sync.now();
    expect(await both()).toMatchObject({ interview: asked, beliefs: [{ mine: false }] });
  });

  it("a row that both made while offline has what each of them wrote", async () => {
    const [phone, mac] = [await device(), await device()];
    const id = await dayId(ANNA, "daily_cards", SUNDAY);
    await phone.store.put("daily_cards", { id, local_date: SUNDAY, focus: "I pause first." });
    await pause(5);
    await mac.store.put("daily_cards", { id, local_date: SUNDAY, practice: "breaths" });
    await mac.sync.now();
    await phone.sync.now();
    await mac.sync.now();
    for (const { store } of [phone, mac]) expect(store.all("daily_cards")).toMatchObject([{ focus: "I pause first.", practice: "breaths" }]);
  });

  it.each(["phone", "mac"])("the newest wins where both changed the same thing, here the %s", async (last) => {
    const { phone, mac, id, both } = await pair("daily_cards", { local_date: SUNDAY, focus: "Old" });
    const [first, second] = last === "phone" ? [mac, phone] : [phone, mac];
    await first.store.put("daily_cards", { id, focus: "Older" });
    await pause(5);
    await second.store.put("daily_cards", { id, focus: "Newest" });
    await mac.sync.now();
    expect(await both()).toMatchObject({ focus: "Newest" });
  });

  it("an edit made while the last one is being sent is not lost, and neither is the other device's", async () => {
    const { phone, mac, id, both } = await pair("daily_cards", { local_date: SUNDAY, focus: "Old" });
    await phone.store.put("daily_cards", { id, focus: "One" });
    const sending = phone.sync.now();
    await phone.store.put("daily_cards", { id, focus: "Two" });
    await mac.store.put("daily_cards", { id, practice: "breaths" });
    await Promise.all([sending, mac.sync.now()]);
    expect(await both()).toMatchObject({ focus: "Two", practice: "breaths" });
  });

  it("nothing is lost when both send at the very same moment", async () => {
    const { phone, mac, id, both } = await pair("daily_cards", { local_date: SUNDAY, focus: "0" });
    for (let n = 1; n <= 15; n++) {
      await Promise.all([
        phone.store.put("daily_cards", { id, focus: `${n}` }),
        mac.store.put("daily_cards", { id, remember: `${n}` }),
      ]);
      await Promise.all([phone.sync.now(), mac.sync.now()]);
      expect(await both()).toMatchObject({ focus: `${n}`, remember: `${n}` });
    }
  });

  it("a lost reply changes nothing", async () => {
    const { phone, id, both } = await pair("daily_cards", { local_date: SUNDAY, focus: "Old" });
    await phone.store.put("daily_cards", { id, focus: "New" });
    const [sent] = await phone.store.outbox();
    await server.db.as(ANNA).query("update daily_cards set focus = 'New', updated_at = $1", [sent.record.updated_at]);
    expect(await both()).toMatchObject({ focus: "New", updated_at: sent.record.updated_at });
  });

  it("an old copy that arrives late takes nothing back", async () => {
    const { phone, mac, id, both } = await pair("daily_cards", { local_date: SUNDAY, focus: "Old" });
    const [old] = phone.store.all("daily_cards");
    await mac.store.put("daily_cards", { id, practice: "breaths" });
    await mac.sync.now();
    await phone.sync.now();
    await phone.store.put("daily_cards", { id, focus: "New" });
    await phone.store.applyRemote("daily_cards", [old]);
    expect(await both()).toMatchObject({ focus: "New", practice: "breaths" });
  });
});

describe("when something goes wrong", () => {
  it("keeps entries while the server is down, then sends each once", async () => {
    const phone = await device();
    server.setMode("down");
    await phone.store.put("good_things", { note: "a" });
    await phone.store.put("good_things", { note: "b" });
    await phone.sync.now();
    expect(phone.state()).toEqual(["offline", 2]);
    server.setMode("ok");
    await phone.sync.now();
    expect(phone.state()).toEqual(["synced", 0]);
    expect((await saved()).map((r) => r.note).sort()).toEqual(["a", "b"]);
  });

  it("adds nothing twice when the reply was lost", async () => {
    const phone = await device();
    await phone.store.put("good_things", { note: "a" });
    server.setMode("lost");
    await phone.sync.now();
    expect(phone.state()).toEqual(["offline", 1]);
    expect(await saved()).toHaveLength(1);
    server.setMode("ok");
    await phone.sync.now();
    expect(phone.state()).toEqual(["synced", 0]);
    expect(await saved()).toHaveLength(1);
  });

  it("waits for sign-in when the session has ended", async () => {
    const phone = await device();
    await phone.store.put("good_things", { note: "a" });
    server.setMode("expired");
    await phone.sync.now();
    expect(phone.state()).toEqual(["signed_out", 1]);
    await phone.signIn();
    await phone.sync.now();
    expect(phone.state()).toEqual(["synced", 0]);
    expect(await saved()).toHaveLength(1);
  });

  it("never sends one person's entries as another", async () => {
    const mixed = await device({ email: "ben@example.com", userId: ANNA });
    await mixed.store.put("good_things", { note: "Anna's" });
    await mixed.sync.now();
    expect(mixed.state()).toEqual(["signed_out", 1]);
    expect(await server.db.as(BEN).query("select * from good_things")).toEqual([]);
  });

  it("sends the rest when the server refuses one", async () => {
    const phone = await device();
    await phone.store.put("good_things", { note: "a" });
    const bad = await phone.store.put("good_things", { note: "x".repeat(15_001) });
    await phone.store.put("good_things", { note: "b" });
    await phone.sync.now();
    expect(phone.state()).toEqual(["error", 1]);
    expect((await saved()).map((r) => r.note).sort()).toEqual(["a", "b"]);
    expect(phone.notes()).toHaveLength(3);
    await phone.store.put("good_things", { id: bad.id, note: "shorter" });
    await phone.sync.now();
    expect(phone.state()).toEqual(["synced", 0]);
  });
});

it("gives up on a server that never answers", async () => {
  // Long enough for the answers that do come, also on a busy machine.
  const phone = await device({ patience: 1_000 });
  await phone.store.put("good_things", { note: "a" });
  server.setMode("hang");
  await phone.sync.now();
  expect(phone.state()).toEqual(["offline", 1]);
  server.setMode("ok");
  await phone.sync.now();
  expect(phone.state()).toEqual(["synced", 0]);
});

describe("volume and timing", () => {
  it("brings 1,200 entries to a new device", async () => {
    await server.db.as(ANNA).query(
      `insert into good_things (id, local_date, note)
       select gen_random_uuid(), '2026-12-22', 'n' || n from generate_series(1, 1200) n`,
    );
    const mac = await device();
    await mac.sync.now();
    expect(new Set(mac.notes()).size).toBe(1200);
    expect(mac.state()).toEqual(["synced", 0]);
    expect(await mac.store.cursor("good_things")).toBeTruthy();
  });

  it("runs once for five calls, and once more for an edit made meanwhile", async () => {
    const phone = await device();
    await phone.store.put("good_things", { note: "a" });
    server.requests.length = 0;
    await Promise.all([1, 2, 3, 4, 5].map(() => phone.sync.now()));
    const posts = () => server.requests.filter((r) => r.startsWith("POST /rest")).length;
    const pulls = () => server.requests.filter((r) => r === "GET /rest/v1/wins").length;
    expect([posts(), pulls()]).toEqual([1, 1]);
    const running = phone.sync.now();
    await phone.store.put("good_things", { note: "b" });
    await running;
    expect(phone.state()).toEqual(["synced", 0]);
    expect((await saved()).map((r) => r.note).sort()).toEqual(["a", "b"]);
  });

  it("syncs by itself on start, shortly after an entry, and then goes quiet", async () => {
    const phone = await device();
    phone.stop = phone.sync.start();
    await vi.waitFor(() => expect(phone.state()).toEqual(["synced", 0]));
    await phone.store.put("good_things", { note: "a" });
    await vi.waitFor(() => expect(phone.state()).toEqual(["waiting", 1]));
    await vi.waitFor(async () => expect(await saved()).toHaveLength(1), 2000);
    await vi.waitFor(() => expect(phone.state()).toEqual(["synced", 0]));
    await pause(100);
    server.requests.length = 0;
    await pause(900);
    expect(server.requests).toEqual([]);
  });

  it("reads again when he comes back during a run, and only once for one return", async () => {
    const phone = await device();
    const page = Object.assign(new EventTarget(), { visibilityState: "visible" });
    vi.stubGlobal("document", page);
    vi.stubGlobal("window", new EventTarget());
    const comeBack = () => {
      page.dispatchEvent(new Event("visibilitychange"));
      window.dispatchEvent(new Event("focus"));
    };
    const pulls = () => server.requests.filter((r) => r === "GET /rest/v1/wins").length;
    try {
      server.setMode("slow");
      server.requests.length = 0;
      phone.stop = phone.sync.start();
      await vi.waitFor(() => expect(pulls()).toBe(1));
      comeBack(); // the first run may have read already
      await pause(200);
      server.setMode("ok");
      await vi.waitFor(() => expect(pulls()).toBe(2), 3000);
      await vi.waitFor(() => expect(phone.state()).toEqual(["synced", 0]));
      await pause(300);
      expect(pulls()).toBe(2);
      comeBack();
      await pause(400);
      expect(pulls()).toBe(3);
    } finally {
      phone.stop();
      phone.stop = () => {};
      vi.unstubAllGlobals();
    }
  });

  it("syncs at once when he comes back just as a failing run ends", async () => {
    const phone = await device();
    vi.stubGlobal("document", Object.assign(new EventTarget(), { visibilityState: "visible" }));
    vi.stubGlobal("window", new EventTarget());
    try {
      server.setMode("down");
      phone.stop = phone.sync.start();
      window.dispatchEvent(new Event("focus"));
      await vi.waitFor(() => expect(phone.state()).toEqual(["offline", 0]), { interval: 1 });
      server.setMode("ok");
      await vi.waitFor(() => expect(phone.state()).toEqual(["synced", 0]), 2000);
    } finally {
      phone.stop();
      phone.stop = () => {};
      vi.unstubAllGlobals();
    }
  });

  it("sends what is written in the last moment of a sync that something else asked for", async () => {
    const phone = await device();
    phone.stop = phone.sync.start();
    await vi.waitFor(() => expect(phone.state()).toEqual(["synced", 0]));
    await pause(50);
    const outbox = phone.store.outbox;
    let looks = 0;
    phone.store.outbox = async () => {
      const items = await outbox();
      // It has looked for the last time, and has not ended yet.
      if (++looks === 3) await phone.store.put("wins", { note: "a" });
      return items;
    };
    await phone.sync.now();
    await vi.waitFor(async () => expect(await server.db.as(ANNA).query("select note from wins")).toEqual([{ note: "a" }]), 2000);
  });

  it("tries again by itself, also when something else asked for the sync that failed", async () => {
    const phone = await device();
    phone.stop = phone.sync.start();
    await vi.waitFor(() => expect(phone.state()).toEqual(["synced", 0]));
    await pause(50);
    server.setMode("down");
    await phone.store.put("good_things", { note: "a" });
    expect(await phone.sync.now()).toBe("offline"); // the reply to an entry begins with a sync
    server.setMode("ok");
    await vi.waitFor(async () => expect(await saved()).toHaveLength(1), 2000);
  });

  it("does not wait for the next retry when something new is written", async () => {
    const phone = await device();
    server.setMode("down");
    phone.stop = phone.sync.start();
    await vi.waitFor(() => expect(phone.state()).toEqual(["offline", 0]));
    server.setMode("ok");
    await phone.store.put("good_things", { note: "a" });
    await vi.waitFor(() => expect(phone.state()).toEqual(["synced", 0]), 2000);
  });

  it("tries again by itself after a failure, waiting longer each time", async () => {
    const phone = await device();
    server.setMode("down");
    await phone.store.put("good_things", { note: "a" });
    const waits: number[] = [];
    const real = setTimeout;
    vi.spyOn(globalThis, "setTimeout").mockImplementation(((fn: () => void, ms = 0) => {
      if (ms < 5000) return real(fn, ms);
      waits.push(ms);
      if (waits.length === 3) server.setMode("ok");
      return real(fn, 1);
    }) as typeof setTimeout);
    phone.stop = phone.sync.start();
    await vi.waitFor(() => expect(phone.state()).toEqual(["synced", 0]), 3000);
    vi.restoreAllMocks();
    expect(waits.slice(0, 3)).toEqual([5000, 10_000, 20_000]);
    expect(await saved()).toHaveLength(1);
  });
});
