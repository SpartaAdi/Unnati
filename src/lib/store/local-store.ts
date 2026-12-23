/**
 * Everything the person writes, saved on this device first.
 * An entry and its place in the outbox are written in one transaction, so
 * nothing is ever saved without also being queued for sync.
 */
import { deleteDB, openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction } from "idb";
import { DEFAULT_TIME_ZONE, isTimeZone, localDate } from "../day";
import { CONTENT_FIELDS, TABLES, type RecordOf, type TableName } from "../records";

export type AnyRecord = { [T in TableName]: RecordOf<T> }[TableName];
export type OutboxItem = { [T in TableName]: { table: T; record: RecordOf<T> } }[TableName];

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
interface Schema extends DBSchema {
  records: { key: Key; value: AnyRecord };
  outbox: { key: Key; value: true };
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

const emptyContent = (table: TableName) => Object.fromEntries(CONTENT_FIELDS[table].map((f) => [f, null]));

export async function openStore(userId: string, now: () => Date = () => new Date()): Promise<LocalStore> {
  const name = `unnati-${userId}`;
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
        result = {
          ...emptyContent(table),
          ...(previous ?? {
            id,
            local_date: input.local_date ?? localDate(now(), timeZone()),
            created_at: updated_at,
            deleted_at: null,
          }),
          ...given,
          updated_at,
        } as AnyRecord;
        await save(key, result);
        await tx.objectStore("outbox").put(true, key);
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
          const wins = row.deleted_at
            ? !mine?.deleted_at || time(row.updated_at) > time(mine.updated_at)
            : !mine || (!mine.deleted_at && time(row.updated_at) > time(mine.updated_at));
          if (!wins) continue;
          await save(key, clean(table, row));
          await tx.objectStore("outbox").delete(key);
        }
      });
    },

    outbox: () =>
      withDb(async (d) => {
        const tx = d.transaction(["records", "outbox"]);
        const keys = await tx.objectStore("outbox").getAllKeys();
        const records = await Promise.all(keys.map((key) => tx.objectStore("records").get(key)));
        return keys.map(([table], i) => ({ table, record: records[i] }) as OutboxItem);
      }),

    async ack(table, id, sentUpdatedAt, stored) {
      const key: Key = [table, id];
      await write(async (tx, save) => {
        const mine = await tx.objectStore("records").get(key);
        const editedSince = mine && time(mine.updated_at) !== time(sentUpdatedAt);
        if (editedSince && !stored.deleted_at) return;
        await save(key, clean(table, stored));
        await tx.objectStore("outbox").delete(key);
      });
    },

    cursor: async (table) => (await withDb((d) => d.get("meta", `cursor:${table}`))) ?? null,
    setCursor: async (table, syncedAt) => {
      await withDb((d) => d.put("meta", syncedAt, `cursor:${table}`));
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
  table: "daily_cards" | "evenings" | "app_settings" | "profiles",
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
