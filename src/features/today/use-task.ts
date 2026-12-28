"use client";

import { useEffect, useSyncExternalStore } from "react";
import { stopped, type Task, type TaskSaid } from "@/lib/coach/task";
import { useRecords, useSession, useStore } from "@/lib/data-provider";
import type { LocalDate } from "@/lib/day";
import { useCard } from "./use-card";

/** One value for the whole app, kept on this device, because he can tap in more than one place. */
function kept<T extends { date: LocalDate }>(key: string) {
  let value: T | null = null;
  let stored: string | null = null;
  const looking = new Set<() => void>();
  return {
    /** Read each time, because signing out and other tabs change it too. The same object until it changes. */
    read(): T | null {
      try {
        const now = localStorage.getItem(key);
        if (now !== stored) {
          stored = now;
          value = now ? (JSON.parse(now) as T) : null;
        }
      } catch {
        // No storage: what is in memory counts.
      }
      return value;
    },
    write(next: T | null) {
      value = next;
      try {
        const text = next && JSON.stringify(next);
        if (text) localStorage.setItem(key, text);
        else localStorage.removeItem(key);
        stored = text;
      } catch {
        // No storage: it stays until the app is reloaded.
      }
      looking.forEach((look) => look());
    },
    watch(look: () => void) {
      looking.add(look);
      return () => void looking.delete(look);
    },
  };
}

interface Tapped {
  date: LocalDate;
  said: TaskSaid | null;
  /** The app's own task, to be written down with what he said. */
  task: string | null;
}
/** What he tapped and is not saved yet. */
const tapped = kept<Tapped>("unnati:task-said");
/** Which size of the task he looks at. */
const size = kept<{ date: LocalDate; small: boolean }>("unnati:task-size");
let saving: Tapped | null = null;

/**
 * The one thing of a day: which size stands there, and what he said about it. A tap counts at once on this device,
 * and for the others after a sync. The reason is the same as for Done on the morning card.
 */
export function useTask(date: LocalDate): {
  task: Task;
  small: boolean;
  setSmall(small: boolean): void;
  said: TaskSaid | null;
  say(said: TaskSaid | null): void;
} {
  const { sync, refresh } = useSession();
  const { all } = useStore();
  const { save, task, appsTask, said } = useCard(date);
  const cards = useRecords("daily_cards");
  const last = useSyncExternalStore(tapped.watch, tapped.read, () => null);
  const looked = useSyncExternalStore(size.watch, size.read, () => null);
  const mine = last?.date === date ? last : null;
  useEffect(() => {
    if (sync !== "synced" || !mine) return;
    // It goes on when this place closes, and only the first of several places saves.
    void refresh().then(async (fresh) => {
      if (!fresh || tapped.read() !== mine || saving === mine) return;
      saving = mine;
      try {
        // What he typed on his other device meanwhile stays.
        const his = all("daily_cards").some((c) => c.local_date === date && c.focus?.trim());
        await save({ task_done: mine.said, ...(mine.said && mine.task && !his && { focus: mine.task }) });
        // Unless he tapped again meanwhile. That is saved next.
        if (tapped.read() === mine) tapped.write(null);
      } finally {
        saving = null;
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `save` is new on every render, and the rest decides
  }, [sync, mine, date]);
  const now = mine ? mine.said : said;
  return {
    task,
    // After a stop the small one stands there by itself. Nothing says why.
    small: now === "small" || (now !== "full" && (looked?.date === date ? looked.small : stopped(cards, date))),
    setSmall: (small) => size.write({ date, small }),
    said: now,
    say: (next) => tapped.write({ date, said: next, task: appsTask ? task.full : null }),
  };
}
