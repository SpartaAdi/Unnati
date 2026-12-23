import "fake-indexeddb/auto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchWithin } from "@/lib/fetch-within";
import { openStore, type LocalStore } from "@/lib/store/local-store";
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
  for (const d of devices) {
    d.stop();
    await d.store.destroy();
  }
  devices = [];
});

/** One phone or Mac: its own storage, its own session, its own clock. */
async function device({ skew = 0, email = "anna@example.com", userId = ANNA, patience = 20_000 } = {}) {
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
  const prefix = crypto.randomUUID();
  const opening = vi
    .spyOn(indexedDB, "open")
    .mockImplementation((n, v) => real.call(indexedDB, prefix + n, v));
  const store = await openStore(userId, () => new Date(Date.now() + skew));
  opening.mockRestore();
  const states: [SyncState, number][] = [];
  const sync = createSync({ store, client, userId, onState: (...s) => states.push(s) });
  const made = {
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
    const bad = await phone.store.put("good_things", { note: "x".repeat(1501) });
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
  const phone = await device({ patience: 100 });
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
