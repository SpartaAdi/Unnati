"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { canStore, forgetSession, getClient, lastUser, signInWith, USER_KEY } from "./auth/session";
import { setCovered } from "./cover";
import { DEFAULT_TIME_ZONE, isTimeZone, type LocalDate } from "./day";
import type { RecordOf, TableName } from "./records";
import { keepDevice, turnOff } from "./reminders/device";
import { slotTimes } from "./reminders/slots";
import { draftNames } from "./store/drafts";
import { clearLeftovers, dayId, openStore, type LocalStore } from "./store/local-store";
import { atMost } from "./at-most";
import { createSync, type Sync, type SyncState } from "./sync/sync";

type Status = "unknown" | "signed_out" | "ready" | "no_storage";
interface Open {
  userId: string;
  store: LocalStore;
  sync: Sync;
  stop(): void;
}
/** What signing out would lose: entries not synced, and text never saved. */
export interface Unsaved {
  waiting: number;
  text: boolean;
}
interface Session {
  status: Status;
  sync: SyncState;
  needsSignIn: boolean;
  /** Syncs now. True if this device then has everything the server has. */
  refresh(): Promise<boolean>;
  /** Returns what went wrong, in plain words, or null. */
  signIn(email: string, password: string): Promise<string | null>;
  /** If something would be lost it does nothing and says what, unless forced. */
  signOut(force?: boolean): Promise<Unsaved>;
}

const NOTHING: Unsaved = { waiting: 0, text: false };
/** How long signing out waits for a server that may not answer. */
const PATIENCE_MS = 3_000;
/** How often this device's reminder address is checked. */
const KEEP_MS = 6 * 60 * 60_000;

const SessionContext = createContext<Session | null>(null);
const OpenContext = createContext<Open | null>(null);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>("unknown");
  const [sync, setSync] = useState<SyncState>("waiting");
  const [open, setOpen] = useState<Open | null>(null);
  const current = useRef<Open | null>(null);

  const enter = useCallback(async (userId: string) => {
    try {
      const store = await openStore(userId);
      const engine = createSync({
        store,
        client: getClient(),
        userId,
        onState: (state) => current.current?.store === store && setSync(state),
      });
      current.current = { userId, store, sync: engine, stop: () => {} };
      current.current.stop = engine.start();
      setOpen(current.current);
      setStatus("ready");
    } catch {
      setStatus("no_storage");
    }
  }, []);

  useEffect(() => {
    let left = false;
    void (async () => {
      const storable = await canStore();
      if (left) return;
      const user = storable ? lastUser() : null;
      if (user) await enter(user);
      else {
        // Before the form, so that it never runs while he signs in.
        if (storable) await atMost(PATIENCE_MS, clearLeftovers().catch(() => {}));
        setStatus(storable ? "signed_out" : "no_storage");
      }
      if (left) leave();
    })();
    function leave() {
      current.current?.stop();
      current.current?.store.close();
      current.current = null;
    }
    // Signed in or out in another tab.
    const onStorage = (event: StorageEvent) => {
      if (event.key === USER_KEY && event.newValue !== event.oldValue) window.location.reload();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      left = true;
      window.removeEventListener("storage", onStorage);
      leave();
    };
  }, [enter]);

  // On opening, and on coming back after some hours, because a phone can keep the app open for days.
  const kept = useRef(0);
  useEffect(() => {
    if (sync !== "synced") return; // only when the server is known to answer
    const keep = () => {
      if (document.visibilityState !== "visible" || Date.now() - kept.current < KEEP_MS) return;
      kept.current = Date.now();
      void keepDevice();
    };
    keep();
    window.addEventListener("focus", keep);
    document.addEventListener("visibilitychange", keep);
    return () => {
      window.removeEventListener("focus", keep);
      document.removeEventListener("visibilitychange", keep);
    };
  }, [sync]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const result = await signInWith(email, password);
      if ("problem" in result) return result.problem;
      const here = current.current;
      if (here && here.userId !== result.id) {
        await getClient().auth.signOut({ scope: "local" });
        return "That's a different account. Sign out first.";
      }
      if (here) await here.sync.now();
      else {
        localStorage.setItem(USER_KEY, result.id);
        void navigator.storage?.persist?.();
        await enter(result.id);
      }
      return null;
    },
    [enter],
  );

  const refresh = useCallback(async () => (await current.current?.sync.now()) === "synced", []);

  const signOut = useCallback(async (force = false) => {
    const here = current.current;
    if (!here) return NOTHING;
    if (!force) {
      if ((await here.store.outbox()).length) await atMost(PATIENCE_MS, here.sync.now());
      const unsaved = { waiting: (await here.store.outbox()).length, text: draftNames().length > 0 };
      if (unsaved.waiting || unsaved.text) return unsaved;
    }
    here.stop();
    current.current = null;
    // Reminders go first, because the database is told with this session.
    const forget = atMost(PATIENCE_MS, turnOff()).then(() => atMost(PATIENCE_MS, forgetSession()));
    await Promise.all([forget, here.store.destroy()]);
    setCovered(false);
    setOpen(null);
    setStatus("signed_out");
    return NOTHING;
  }, []);

  const session = useMemo(
    () => ({ status, sync, needsSignIn: status === "ready" && sync === "signed_out", refresh, signIn, signOut }),
    [status, sync, refresh, signIn, signOut],
  );
  return (
    <SessionContext value={session}>
      <OpenContext value={open}>{children}</OpenContext>
    </SessionContext>
  );
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession needs DataProvider");
  return session;
}

const NONE: never[] = [];
const never = () => () => {};

/** Saved entries, oldest first. Updates by itself, whichever device or tab made the change. */
export function useRecords<T extends TableName>(table: T): RecordOf<T>[] {
  const store = useContext(OpenContext)?.store;
  return useSyncExternalStore(
    store?.subscribe ?? never,
    () => store?.all(table) ?? NONE,
    () => NONE,
  );
}

/** `all` is what is saved at this instant. The screen can be one tap behind it. */
export function useStore(): Pick<LocalStore, "all" | "put" | "remove" | "isDeleted"> {
  const open = useContext(OpenContext);
  return useMemo(() => {
    const ready = () => {
      if (!open) throw new Error("Not signed in");
      return open.store;
    };
    return {
      all: (table) => ready().all(table),
      put: async (table, record) => ready().put(table, record),
      remove: async (table, id) => ready().remove(table, id),
      isDeleted: (table, id) => open?.store.isDeleted(table, id) ?? false,
    };
  }, [open]);
}

/** Saves the one row of a day, or of a Sunday. Two devices offline on the same day still end up with one. */
export function usePutDay() {
  const userId = useContext(OpenContext)?.userId;
  const { put } = useStore();
  return useCallback(
    async <T extends "daily_cards" | "evenings" | "profiles" | "traits">(table: T, date: LocalDate, fields: Partial<RecordOf<T>>) => {
      if (!userId) throw new Error("Not signed in");
      return put(table, { ...fields, id: await dayId(userId, table, date), local_date: date } as Partial<RecordOf<T>>);
    },
    [userId, put],
  );
}

/** The id of a row with a place of its own, such as the third question of the talk. The same on every device. */
export function useFixedId() {
  const userId = useContext(OpenContext)?.userId;
  return useCallback(
    async (table: "talk" | "facts" | "proofs", place: string) => {
      if (!userId) throw new Error("Not signed in");
      return dayId(userId, table, place);
    },
    [userId],
  );
}

/** The one row of settings, the same on every device. */
export function useSettings() {
  const userId = useContext(OpenContext)?.userId;
  const { put } = useStore();
  const saved = useRecords("app_settings")[0];
  const zone = saved?.time_zone;
  return {
    timeZone: zone && isTimeZone(zone) ? zone : DEFAULT_TIME_ZONE,
    times: slotTimes(saved?.slot_times),
    repeatMinutes: saved?.repeat_minutes ?? null,
    repeatCount: saved?.repeat_count ?? 1,
    async change(fields: Partial<RecordOf<"app_settings">>) {
      if (userId) await put("app_settings", { ...fields, id: await dayId(userId, "app_settings", "only") });
    },
  };
}
