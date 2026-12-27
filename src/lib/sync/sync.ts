/**
 * Sends what is waiting on this device, then fetches what changed elsewhere.
 * The server decides which version wins; the device then takes the server's copy.
 * In rows that several parts of the app write to, the changes of both devices are joined (see SHARED in the store).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { TABLES, type RecordOf, type TableName } from "../records";
import type { AnyRecord, LocalStore, OutboxItem } from "../store/local-store";

export type SyncState = "synced" | "waiting" | "offline" | "signed_out" | "error";

export interface Sync {
  now(): Promise<SyncState>;
  /** Syncs now, after each entry, and whenever the app comes back. Returns stop. */
  start(): () => void;
}

const PUSH_SIZE = 50;
const PULL_SIZE = 500;
/** Read a little further back: a slow save can appear after a quicker, later one. */
const OVERLAP_MS = 5_000;
const AFTER_ENTRY_MS = 500;
/** Coming back fires several events at once. They count as one. */
const AFTER_RETURN_MS = 50;
const FIRST_RETRY_MS = 5_000;
const LAST_RETRY_MS = 5 * 60_000;

/** Stops a run. Anything else that goes wrong concerns one entry only. */
class Stopped extends Error {
  constructor(readonly state: "offline" | "signed_out") {
    super(state);
  }
}

type Row = AnyRecord & { synced_at: string };
type Reply = { data: unknown; error: unknown; status: number };

/** Rows in one request must have the same fields: what one of them doesn't know would be emptied by the others. */
function alike(items: OutboxItem[]): OutboxItem[][] {
  const groups = new Map<string, OutboxItem[]>();
  for (const item of items) {
    const fields = Object.keys(item.record).sort().join();
    groups.set(fields, [...(groups.get(fields) ?? []), item]);
  }
  return [...groups.values()];
}

const versionOf = ({ table, record }: OutboxItem) => `${table}/${record.id}/${record.updated_at}`;

export function createSync({
  store,
  client,
  userId,
  onState,
}: {
  store: LocalStore;
  client: SupabaseClient;
  userId: string;
  onState(state: SyncState, waiting: number): void;
}): Sync {
  let state: SyncState = "waiting";
  let running: Promise<SyncState> | null = null;
  let changedWhileRunning = false;
  /** Looks if something is still to be sent. Set while it syncs by itself. */
  let lookAgain: (() => void) | null = null;
  /** Versions the server refused. Not sent again until edited or retried. */
  let refused = new Set<string>();

  function report(next: SyncState, waiting: number) {
    state = next;
    onState(next, waiting);
  }

  async function checkSession() {
    const { data, error } = await client.auth.getSession();
    if (data.session) {
      if (data.session.user.id !== userId) throw new Stopped("signed_out");
      return;
    }
    const noAnswer = error?.name === "AuthRetryableFetchError";
    throw new Stopped(noAnswer ? "offline" : "signed_out");
  }

  /** Returns the rows, or null when the server refused them. */
  async function ask(request: () => PromiseLike<Reply>): Promise<Row[] | null> {
    let { data, error, status } = await request();
    if (status === 401) {
      // The device's clock can be slow enough to miss that the session needs renewing.
      const renewed = await client.auth.refreshSession();
      if (renewed.error?.name === "AuthRetryableFetchError") throw new Stopped("offline");
      if (renewed.error) throw new Stopped("signed_out");
      ({ data, error, status } = await request());
      if (status === 401) throw new Stopped("signed_out");
    }
    if (!error) return (data ?? []) as Row[];
    if (!status || status >= 500 || status === 408 || status === 429) throw new Stopped("offline");
    return null;
  }

  /**
   * A row that the other device may have changed too. It is replaced only if it is still the version that was
   * changed here. If not, their changes come here first, and the next round sends both.
   */
  async function sendShared(item: OutboxItem): Promise<void> {
    const { table, record, onto } = item;
    const at = client.from(table);
    const stored = await ask(() =>
      (onto
        ? at.update(record).eq("id", record.id).eq("updated_at", onto)
        : at.upsert([record], { onConflict: "id", ignoreDuplicates: true, defaultToNull: false })
      )
        .select()
        .retry(false),
    );
    if (stored?.length) {
      await store.ack(table, record.id, record.updated_at, stored[0] as unknown as RecordOf<typeof table>);
      return;
    }
    const theirs = stored && (await ask(() => client.from(table).select().eq("id", record.id).retry(false)));
    // Still the version it was changed on: the server doesn't want this change, and asking again won't help.
    const moved = theirs?.length && (!onto || Date.parse(String(theirs[0].updated_at)) !== Date.parse(onto));
    if (moved) await store.applyRemote(table, theirs as unknown as RecordOf<typeof table>[]);
    else refused.add(versionOf(item));
  }

  async function send(table: TableName, items: OutboxItem[]): Promise<void> {
    const rows = items.map((item) => item.record);
    const stored = await ask(() =>
      client.from(table).upsert(rows, { onConflict: "id", defaultToNull: false }).select().retry(false),
    );
    if (!stored) {
      if (items.length === 1) refused.add(versionOf(items[0]));
      else for (const item of items) await send(table, [item]);
      return;
    }
    // A row the server did not change holds a newer version, or was deleted.
    const missing = rows.map((r) => r.id).filter((id) => !stored.some((s) => s.id === id));
    const kept = missing.length ? await ask(() => client.from(table).select().in("id", missing).retry(false)) : [];
    const byId = new Map([...stored, ...(kept ?? [])].map((row) => [row.id, row]));
    for (const sent of rows) {
      const row = byId.get(sent.id);
      if (row) await store.ack(table, sent.id, sent.updated_at, row as unknown as RecordOf<typeof table>);
      else refused.add(`${table}/${sent.id}/${sent.updated_at}`);
    }
  }

  async function push() {
    const items = (await store.outbox()).filter((item) => !refused.has(versionOf(item)));
    for (const table of TABLES) {
      for (const item of items) if (item.table === table && item.onto !== undefined) await sendShared(item);
      const mine = items.filter((item) => item.table === table && item.onto === undefined);
      for (const some of alike(mine))
        for (let i = 0; i < some.length; i += PUSH_SIZE) await send(table, some.slice(i, i + PUSH_SIZE));
    }
  }

  async function pull(table: TableName) {
    const last = await store.cursor(table);
    let from = last && new Date(Date.parse(last) - OVERLAP_MS).toISOString();
    for (;;) {
      const rows = await ask(() => {
        const query = client.from(table).select();
        return (from ? query.gte("synced_at", from) : query)
          .order("synced_at")
          .order("id")
          .limit(PULL_SIZE)
          .retry(false); // we have our own, which also tells the person
      });
      if (!rows) throw new Error(`Could not read ${table}`);
      if (!rows.length) return;
      await store.applyRemote(table, rows as unknown as RecordOf<typeof table>[]);
      const reached = rows[rows.length - 1].synced_at;
      await store.setCursor(table, reached);
      if (rows.length < PULL_SIZE || reached === from) return;
      from = reached;
    }
  }

  async function run() {
    refused = new Set();
    let end: SyncState = "synced";
    try {
      if (typeof navigator !== "undefined" && navigator.onLine === false) throw new Stopped("offline");
      await checkSession();
      await push();
      await Promise.all(TABLES.map(pull));
      // Anything written meanwhile goes too, so "synced" is true when we say it.
      while ((await store.outbox()).some((item) => !refused.has(versionOf(item)))) await push();
      if (refused.size) end = "error";
    } catch (error) {
      end = error instanceof Stopped ? error.state : "error";
    }
    report(end, (await store.outbox()).length);
  }

  const sync: Sync = {
    now() {
      running ??= run()
        .catch(() => report("error", 0)) // the store itself failed or was closed
        .then(() => state)
        .finally(() => {
          running = null;
          // Whoever asked for this run: what was written in its last moment, or could not be sent, still has to go.
          if (changedWhileRunning) lookAgain?.();
          changedWhileRunning = false;
        });
      return running;
    },

    start() {
      let stopped = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let due = 0;
      let retry = FIRST_RETRY_MS;
      let goingAgain = false;

      /** The soonest wins: a retry in five seconds must not push back "he is here again, look now". */
      const later = (ms: number) => {
        const at = performance.now() + ms;
        if (timer !== undefined && at >= due) return;
        clearTimeout(timer);
        due = at;
        timer = setTimeout(go, ms);
      };
      const forget = () => {
        clearTimeout(timer);
        timer = undefined;
      };
      async function go() {
        forget();
        if (stopped) return;
        if (running) {
          // It may have read already, so what changed elsewhere since then needs one more run.
          if (goingAgain) return;
          goingAgain = true;
          await running;
          goingAgain = false;
          forget();
          if (stopped) return;
        }
        await sync.now();
        if (stopped) return;
        if (state === "offline" || state === "error") {
          later(retry);
          retry = Math.min(retry * 2, LAST_RETRY_MS);
        } else retry = FIRST_RETRY_MS;
      }
      async function changed() {
        if (running) {
          changedWhileRunning = true;
          return;
        }
        const items = await store.outbox().catch(() => []);
        if (running) changedWhileRunning = true;
        if (stopped || running) return;
        const fresh = items.some((item) => !refused.has(versionOf(item)));
        if (!fresh) return;
        report(state === "synced" ? "waiting" : state, items.length);
        if (state !== "signed_out") later(AFTER_ENTRY_MS);
      }
      const back = () => {
        if (document.visibilityState === "visible") later(AFTER_RETURN_MS);
      };

      lookAgain = () => void changed();
      const unsubscribe = store.subscribe(lookAgain);
      const inBrowser = typeof document !== "undefined";
      if (inBrowser) {
        window.addEventListener("online", back);
        window.addEventListener("focus", back);
        document.addEventListener("visibilitychange", back);
      }
      void go();
      return () => {
        stopped = true;
        lookAgain = null;
        forget();
        unsubscribe();
        if (inBrowser) {
          window.removeEventListener("online", back);
          window.removeEventListener("focus", back);
          document.removeEventListener("visibilitychange", back);
        }
      };
    },
  };
  return sync;
}
