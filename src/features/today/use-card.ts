"use client";

import { useEffect, useState } from "react";
import { type CardText, tomorrow } from "@/lib/coach/tally";
import { usePutDay, useRecords, useSession } from "@/lib/data-provider";
import { addDays, type LocalDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";

/**
 * The card for a day, worked out from everything before it. Only his focus, Gemini's note and Done are saved.
 * Words from his entries are looked up each time, so a deleted entry is gone from here too.
 */
export function useCard(date: LocalDate): {
  card: CardText & { note: string | null };
  saved: RecordOf<"daily_cards"> | undefined;
  /** False on the very first day, when there is nothing to go on. */
  worthShowing: boolean;
  save(fields: Partial<RecordOf<"daily_cards">>): Promise<unknown>;
} {
  const checks = useRecords("mood_checks");
  const situations = useRecords("situations");
  const wins = useRecords("wins");
  const goodThings = useRecords("good_things");
  const sprint = useRecords("sprints").findLast((s) => s.status === "active") ?? null;
  const saved = useRecords("daily_cards").find((c) => c.local_date === date);
  const putDay = usePutDay();

  const goodChecks = checks.filter((c) => c.side === "good" && c.note && !c.is_private && !c.review?.pattern);
  const text = tomorrow({
    checks,
    situations,
    wins,
    goodThings: [...goodThings, ...goodChecks.map((c) => ({ ...c, note: c.note }))].sort(
      (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at),
    ),
    sprint,
    today: addDays(date, -1),
  });
  return {
    card: { ...text, focus: saved?.focus ?? text.focus, note: saved?.do_line ?? null },
    saved,
    worthShowing: !!saved || !!sprint || [...checks, ...goodThings].some((e) => e.local_date < date),
    save: (fields) => putDay("daily_cards", date, fields),
  };
}

const READ_KEY = "unnati:card-read";
const lastRead = () => {
  try {
    return localStorage.getItem(READ_KEY);
  } catch {
    return null;
  }
};

/**
 * Done, at once on this device. It is saved for the others only after a sync: a device that has not seen
 * tonight's card yet would otherwise replace the focus he typed on another one.
 */
export function useCardDone(date: LocalDate): [done: boolean, finish: () => void] {
  const { sync, refresh } = useSession();
  const { saved, save } = useCard(date);
  const [read, setRead] = useState(lastRead);
  const doneHere = read === date;
  const doneEverywhere = !!saved?.done_at;
  useEffect(() => {
    if (sync !== "synced" || !doneHere || doneEverywhere) return;
    let still = true;
    // "synced" can be hours old, so it looks once more before it writes.
    void refresh().then((fresh) => fresh && still && save({ done_at: new Date().toISOString() }));
    return () => {
      still = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `save` is new on every render, and the rest decides
  }, [sync, doneHere, doneEverywhere, date]);
  const finish = () => {
    setRead(date);
    try {
      localStorage.setItem(READ_KEY, date);
    } catch {
      // No storage: it is done until the app is reloaded.
    }
  };
  return [doneHere || doneEverywhere, finish];
}
