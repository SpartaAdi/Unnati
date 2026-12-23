"use client";

import { useEffect, useState } from "react";
import { STEPS } from "@/lib/coach/playbook";
import { type Practice, practiceFor } from "@/lib/coach/practices";
import { confirmed, usable } from "@/lib/coach/drives";
import { toughReply } from "@/lib/coach/replies";
import { type CardText, mostly, stepOrder, tomorrow } from "@/lib/coach/tally";
import { usePutDay, useRecords, useSession } from "@/lib/data-provider";
import { addDays, type LocalDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";

/**
 * The card for a day, worked out from everything before it. Saved are only his focus, the practice, Done,
 * and what Gemini said the evening before, in a field of its own.
 * Words from his entries are looked up each time, so a deleted entry is gone from here too.
 */
export function useCard(date: LocalDate): {
  card: CardText & { note: string | null };
  saved: RecordOf<"daily_cards"> | undefined;
  /** What stands in his box in the evening: his own words, or the app's. Gemini's are only offered. */
  ownFocus: string;
  /** False on the very first day, when there is nothing to go on. */
  worthShowing: boolean;
  save(fields: Partial<RecordOf<"daily_cards">>): Promise<unknown>;
  practice: Practice;
  practiceDone: boolean | null;
} {
  const checks = useRecords("mood_checks");
  const situations = useRecords("situations");
  const wins = useRecords("wins");
  const goodThings = useRecords("good_things");
  const sprint = useRecords("sprints").findLast((s) => s.status === "active") ?? null;
  const cards = useRecords("daily_cards");
  const profiles = useRecords("profiles");
  const saved = cards.find((c) => c.local_date === date);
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
    mine: confirmed(profiles),
    today: addDays(date, -1),
  });
  const coach = usable(saved?.coach, checks) ? saved!.coach! : null;
  const practice = saved?.practice ?? coach?.practice ?? practiceFor(mostly(checks, sprint, addDays(date, -1)), cards, date);
  // What he felt today comes first, with what helps against it.
  const tough = checks.findLast((c) => c.local_date === date && c.side === "tough" && c.emotion && !c.is_private);
  const watch = tough
    ? { watch_emotion: tough.emotion!, watch_how: STEPS[toughReply(tough)?.now ?? stepOrder(checks)[0]].how }
    : coach && { watch_emotion: coach.emotion, watch_how: coach.how };
  return {
    card: { ...text, ...watch, focus: saved?.focus ?? coach?.focus ?? text.focus, note: coach?.note ?? null },
    practice,
    practiceDone: saved?.practice_done ?? null,
    saved,
    ownFocus: saved?.focus ?? text.focus,
    worthShowing: !!saved || !!sprint || [...checks, ...goodThings].some((e) => e.local_date < date),
    save: (fields) => putDay("daily_cards", date, fields),
  };
}

const DID_KEY = "unnati:did-it";
interface Tapped {
  date: LocalDate;
  practice: Practice;
  done: boolean | null;
}
const lastTapped = (): Tapped | null => {
  try {
    return JSON.parse(localStorage.getItem(DID_KEY) ?? "null") as Tapped | null;
  } catch {
    return null;
  }
};
function keepTapped(tapped: Tapped | null) {
  try {
    if (tapped) localStorage.setItem(DID_KEY, JSON.stringify(tapped));
    else localStorage.removeItem(DID_KEY);
  } catch {
    // No storage: it waits for the sync until the app is reloaded.
  }
}

/**
 * Did it, not today, or not said yet. At once on this device, and for the others after a sync.
 * The reason is the same as for Done, below.
 */
export function useDidIt(date: LocalDate): [done: boolean | null, say: (done: boolean | null) => void] {
  const { sync, refresh } = useSession();
  const { save, practice, practiceDone } = useCard(date);
  const [last, setLast] = useState(lastTapped);
  const tapped = last?.date === date ? last : null;
  useEffect(() => {
    if (sync !== "synced" || !tapped) return;
    let still = true;
    void refresh().then(async (fresh) => {
      if (!fresh || !still) return;
      await save({ practice: tapped.practice, practice_done: tapped.done });
      // Unless he tapped again meanwhile. That is saved next. Not `still`: this save itself starts a sync.
      if (JSON.stringify(lastTapped()) === JSON.stringify(tapped)) keepTapped(null);
      setLast((now) => (now === tapped ? null : now));
    });
    return () => {
      still = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `save` is new on every render, and the rest decides
  }, [sync, tapped]);
  const say = (done: boolean | null) => {
    const next = { date, practice, done };
    keepTapped(next);
    setLast(next);
  };
  return [tapped ? tapped.done : practiceDone, say];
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
