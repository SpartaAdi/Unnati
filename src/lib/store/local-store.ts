/**
 * Everything the person writes, saved on this device first.
 * An entry and its place in the outbox are written in one transaction, so
 * nothing is ever saved without also being queued for sync.
 */
import { deleteDB, openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction } from "idb";
import { DEFAULT_TIME_ZONE, isTimeZone, localDate } from "../day";
import { CONTENT_FIELDS, TABLES, type RecordOf, type TableName } from "../records";

export type AnyRecord = { [T in TableName]: RecordOf<T> }[TableName];
/** `onto`: the server's version that this was changed on, or null for a new one. Only for rows that several devices share. */
export type OutboxItem = { [T in TableName]: { table: T; record: RecordOf<T>; onto?: string | null } }[TableName];

export interface LocalStore {
  /** Oldest first, without deleted entries. The same array until something changes. */
  all<T extends TableName>(table: T): RecordOf<T>[];
  /** False for an entry this device has never seen. */
  isDeleted(table: TableName, id: string): boolean;
  /** Adds an entry, or changes the given fields of an existing one. */
  put<T extends TableName>(table: T, record: Partial<RecordOf<T>> & { id?: string }): Promise<RecordOf<T>>;
  /** Final on every device, and leaves no text behind. */
  remove(table: TableName, id: string): Promise<void>;
  applyRemote<T extends TableName>(table: T, rows: RecordOf<T>[]): Promise<void>;
  outbox(): Promise<OutboxItem[]>;
  /** The server now holds `stored` for the version sent with `sentUpdatedAt`. */
  ack<T extends TableName>(table: T, id: string, sentUpdatedAt: string, stored: RecordOf<T>): Promise<void>;
  cursor(table: TableName): Promise<string | null>;
  setCursor(table: TableName, syncedAt: string): Promise<void>;
  subscribe(listener: () => void): () => void;
  close(): void;
  /** Removes everything from this device. */
  destroy(): Promise<void>;
}

export class StorageUnavailable extends Error {
  name = "StorageUnavailable";
}
export class EntryDeleted extends Error {
  name = "EntryDeleted";
  message = "This entry was deleted on another device.";
}

type Key = [TableName, string];
/** Rows that several parts of the app write to. Here the newest edit wins field by field, elsewhere the whole entry. */
const SHARED: ReadonlySet<TableName> = new Set(["app_settings", "daily_cards", "profiles", "sprints", "talk", "proofs"]);
/** Said in one go, so kept or replaced in one piece. A No looks like "never asked" in the first field, not in the second. */
const TOGETHER = [
  ["gemini_since", "gemini_answered_at"],
  ["practice", "practice_done"],
];
/** The server's values under the changes that are waiting, and which version they are from. */
type Replaced = Record<string, unknown>;
interface Schema extends DBSchema {
  records: { key: Key; value: AnyRecord };
  outbox: { key: Key; value: true | Replaced };
  meta: { key: string; value: string };
}
type Tx = IDBPTransaction<Schema, ("records" | "outbox")[], "readwrite">;

const BASE = ["id", "local_date", "created_at", "updated_at", "deleted_at"];
const time = (iso: string) => Date.parse(iso);

/** Keeps only our own fields, with every time written the same way. */
function clean<T extends TableName>(table: T, row: RecordOf<T>): AnyRecord {
  const source = row as unknown as Record<string, unknown>;
  const fields = [...BASE, ...CONTENT_FIELDS[table]].map((name) => {
    const value = source[name] ?? null;
    return [name, name.endsWith("_at") && value ? new Date(value as string).toISOString() : value];
  });
  return Object.fromEntries(fields) as AnyRecord;
}

/** Written by an older version of the app, which did not know every field. What is missing is unknown, not empty. */
const isOlder = (table: TableName, row: AnyRecord) => CONTENT_FIELDS[table].some((field) => !(field in row));

/** The database sorts the keys of what it keeps, so their order says nothing. */
const plain = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(plain)
    : value && typeof value === "object"
      ? Object.fromEntries(Object.entries(value).sort().map(([key, v]) => [key, plain(v)]))
      : value;
const same = (a: unknown, b: unknown) => JSON.stringify(plain(a ?? null)) === JSON.stringify(plain(b ?? null));
const only = (record: Replaced, names: string[]): Replaced => Object.fromEntries(names.map((name) => [name, record[name] ?? null]));

/** Their row with what is waiting here on top. Where both changed the same thing, the newest wins. */
function joined(mine: AnyRecord, replaced: Replaced, theirs: AnyRecord): { record: AnyRecord; replaced: Replaced | null } {
  const [here, there] = [mine, theirs] as unknown as Replaced[];
  const newer = time(mine.updated_at) > time(theirs.updated_at);
  const changedThere = (f: string) =>
    (TOGETHER.find((names) => names.includes(f)) ?? [f]).some((name) => name in replaced && !same(there[name], replaced[name]));
  const left = Object.keys(replaced).filter((f) => f !== "updated_at" && !same(here[f], there[f]) && (newer || !changedThere(f)));
  if (!left.length) return { record: theirs, replaced: null };
  const updated_at = new Date(Math.max(time(mine.updated_at), time(theirs.updated_at) + 1)).toISOString();
  return {
    record: { ...theirs, ...only(here, left), updated_at } as AnyRecord,
    replaced: only(there, [...left, "updated_at"]),
  };
}

const emptyContent = (table: TableName) => Object.fromEntries(CONTENT_FIELDS[table].map((f) => [f, null]));

/** How far a table has been read, with these fields. With a new field it is read again from the start. */
const cursorOf = (table: TableName) => `cursor:${table}:${CONTENT_FIELDS[table]}`;

const PREFIX = "unnati-";

/**
 * For a start without anyone signed in. A tab that was just opening while he signed out in another one can have
 * made its storage again. What was never sent stays, for when he signs in the next time.
 */
export async function clearLeftovers(): Promise<void> {
  for (const { name } of await indexedDB.databases()) {
    if (!name?.startsWith(PREFIX)) continue;
    const store = await openStore(name.slice(PREFIX.length));
    if ((await store.outbox()).length) store.close();
    else await store.destroy();
  }
}

export async function openStore(userId: string, now: () => Date = () => new Date()): Promise<LocalStore> {
  const name = PREFIX + userId;
  const memory = new Map<TableName, Map<string, AnyRecord>>(TABLES.map((t) => [t, new Map()]));
  const lists = new Map<TableName, AnyRecord[]>();
  const listeners = new Set<() => void>();
  let closed = false;

  const connect = () =>
    openDB<Schema>(name, 1, {
      upgrade(db) {
        db.createObjectStore("records");
        db.createObjectStore("outbox");
        db.createObjectStore("meta");
      },
      // Another tab is signing out: let go so it can delete the database.
      blocking(_from, _to, event) {
        closed = true;
        (event.target as IDBDatabase).close();
      },
    });

  let db: IDBPDatabase<Schema>;
  try {
    db = await connect();
    for (const key of await db.getAllKeys("records")) {
      const record = await db.get("records", key);
      if (record) memory.get(key[0])!.set(key[1], record);
    }
  } catch (cause) {
    throw new StorageUnavailable("This browser can't save entries.", { cause });
  }

  /** iOS can drop the connection while the app is in the background. */
  async function withDb<R>(work: (db: IDBPDatabase<Schema>) => Promise<R>): Promise<R> {
    try {
      return await work(db);
    } catch (error) {
      if (closed || (error as Error).name !== "InvalidStateError") throw error;
      db = await connect();
      return work(db);
    }
  }

  const channel = new BroadcastChannel(name);
  channel.onmessage = async ({ data }: MessageEvent<Key[]>) => {
    if (closed) return;
    const fresh = await withDb((d) => Promise.all(data.map((key) => d.get("records", key))));
    show(data.map((key, i) => [key, fresh[i]]));
  };

  function show(changes: [Key, AnyRecord | undefined][]) {
    if (closed || !changes.length) return;
    for (const [[table, id], record] of changes) {
      if (record) memory.get(table)!.set(id, record);
      lists.delete(table);
    }
    listeners.forEach((listener) => listener());
  }

  /** Runs the work in one transaction: all of it is saved, or none. */
  async function write(
    work: (tx: Tx, save: (key: Key, record: AnyRecord) => Promise<unknown>) => Promise<void>,
  ) {
    const changes = await withDb(async (d) => {
      const saved: [Key, AnyRecord][] = [];
      const tx = d.transaction(["records", "outbox"], "readwrite");
      try {
        await work(tx, (key, record) => {
          saved.push([key, record]);
          return tx.objectStore("records").put(record, key);
        });
        await tx.done;
      } catch (error) {
        tx.done.catch(() => {});
        try {
          tx.abort();
        } catch {
          // Already aborted by the browser.
        }
        throw error;
      }
      return saved;
    });
    show(changes);
    if (changes.length && !closed) channel.postMessage(changes.map(([key]) => key));
  }

  function timeZone() {
    const chosen = store.all("app_settings")[0]?.time_zone;
    return chosen && isTimeZone(chosen) ? chosen : DEFAULT_TIME_ZONE;
  }
  /** Always later than the version it replaces, even if the clock went back. */
  const nextTime = (previous?: AnyRecord) =>
    new Date(Math.max(now().getTime(), previous ? time(previous.updated_at) + 1 : 0)).toISOString();

  const store: LocalStore = {
    all<T extends TableName>(table: T) {
      let list = lists.get(table);
      if (!list) {
        list = [...memory.get(table)!.values()]
          .filter((r) => !r.deleted_at)
          .sort((a, b) => time(a.created_at) - time(b.created_at) || (a.id < b.id ? -1 : 1));
        lists.set(table, list);
      }
      return list as unknown as RecordOf<T>[];
    },

    isDeleted: (table, id) => !!memory.get(table)!.get(id)?.deleted_at,

    async put<T extends TableName>(table: T, input: Partial<RecordOf<T>> & { id?: string }) {
      const id = input.id ?? crypto.randomUUID();
      const key: Key = [table, id];
      const given = Object.fromEntries(
        CONTENT_FIELDS[table].filter((f) => input[f] !== undefined).map((f) => [f, input[f]]),
      );
      let result!: AnyRecord;
      await write(async (tx, save) => {
        const previous = await tx.objectStore("records").get(key);
        if (previous?.deleted_at) throw new EntryDeleted();
        const updated_at = nextTime(previous);
        // An entry stays on its day. Only of a page from his journal he says himself which day it is from.
        const moved = (previous as { source?: unknown } | undefined)?.source === "journal" && input.local_date;
        result = {
          ...(previous ?? {
            ...emptyContent(table),
            id,
            local_date: input.local_date ?? localDate(now(), timeZone()),
            created_at: updated_at,
            deleted_at: null,
          }),
          ...(moved && { local_date: moved }),
          ...given,
          updated_at,
        } as AnyRecord;
        await save(key, result);
        const waiting = await tx.objectStore("outbox").get(key);
        // An entry that was made here is on no other device yet.
        const alone = !SHARED.has(table) || !input.id || waiting === true;
        const before = (previous ?? {}) as unknown as Replaced;
        await tx.objectStore("outbox").put(alone || { ...only(before, [...Object.keys(given), "updated_at"]), ...waiting }, key);
      });
      return result as unknown as RecordOf<T>;
    },

    async remove(table, id) {
      const key: Key = [table, id];
      await write(async (tx, save) => {
        const previous = await tx.objectStore("records").get(key);
        if (!previous || previous.deleted_at) return;
        const at = nextTime(previous);
        const blank = { ...previous, ...emptyContent(table), updated_at: at, deleted_at: at } as AnyRecord;
        await save(key, blank);
        await tx.objectStore("outbox").put(true, key);
      });
    },

    async applyRemote(table, rows) {
      await write(async (tx, save) => {
        for (const row of rows) {
          const key: Key = [table, row.id];
          const mine = await tx.objectStore("records").get(key);
          const waiting = await tx.objectStore("outbox").get(key);
          if (mine && !mine.deleted_at && !row.deleted_at && waiting && waiting !== true) {
            const known = waiting.updated_at as string | null;
            // Another tab can bring a copy that is older than what the change was made on.
            if (known && time(row.updated_at) <= time(known)) continue;
            const { record, replaced } = joined(mine, waiting, clean(table, row));
            await save(key, record);
            if (replaced) await tx.objectStore("outbox").put(replaced, key);
            else await tx.objectStore("outbox").delete(key);
            continue;
          }
          // The same version, but with fields that this device could not read before.
          const more = !!mine && isOlder(table, mine) && time(row.updated_at) === time(mine.updated_at);
          const wins = row.deleted_at
            ? !mine?.deleted_at || time(row.updated_at) > time(mine.updated_at)
            : !mine || (!mine.deleted_at && (time(row.updated_at) > time(mine.updated_at) || more));
          if (!wins) continue;
          await save(key, clean(table, row));
          await tx.objectStore("outbox").delete(key);
        }
      });
    },

    outbox: () =>
      withDb(async (d) => {
        const tx = d.transaction(["records", "outbox"]);
        const [keys, waiting] = await Promise.all([tx.objectStore("outbox").getAllKeys(), tx.objectStore("outbox").getAll()]);
        const records = await Promise.all(keys.map((key) => tx.objectStore("records").get(key)));
        return keys.map(([table], i) => {
          const replaced = waiting[i];
          return { table, record: records[i], ...(replaced !== true && { onto: replaced.updated_at }) } as OutboxItem;
        });
      }),

    async ack(table, id, sentUpdatedAt, stored) {
      const key: Key = [table, id];
      await write(async (tx, save) => {
        const mine = await tx.objectStore("records").get(key);
        const editedSince = mine && time(mine.updated_at) !== time(sentUpdatedAt);
        if (editedSince && !stored.deleted_at) {
          const waiting = await tx.objectStore("outbox").get(key);
          const now = clean(table, stored) as unknown as Replaced;
          if (waiting && waiting !== true) await tx.objectStore("outbox").put(only(now, Object.keys(waiting)), key);
          return;
        }
        await save(key, clean(table, stored));
        await tx.objectStore("outbox").delete(key);
      });
    },

    cursor: async (table) => (await withDb((d) => d.get("meta", cursorOf(table)))) ?? null,
    setCursor: async (table, syncedAt) => {
      await withDb((d) => d.put("meta", syncedAt, cursorOf(table)));
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    close() {
      closed = true;
      channel.close();
      db.close();
    },
    async destroy() {
      store.close();
      await deleteDB(name);
    },
  };
  return store;
}

const NAMESPACE = "7f1c1d0e-52a5-4f0a-9c57-6a3b1f0f8d21";

/**
 * The same id on every device for something that exists once per day, so two
 * devices offline on the same day still end up with one entry (UUID v5).
 */
export async function dayId(
  userId: string,
  table: "daily_cards" | "evenings" | "app_settings" | "profiles" | "talk" | "facts" | "traits" | "proofs",
  key: string,
): Promise<string> {
  const namespace = Uint8Array.from(NAMESPACE.replaceAll("-", "").match(/../g)!, (h) => parseInt(h, 16));
  const name = new TextEncoder().encode(`${userId}/${table}/${key}`);
  const hash = await crypto.subtle.digest("SHA-1", new Uint8Array([...namespace, ...name]));
  const bytes = new Uint8Array(hash).slice(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}
