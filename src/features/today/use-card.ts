"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { type TodoNow, todoNow } from "@/lib/coach/activities";
import { STEPS } from "@/lib/coach/playbook";
import { type Practice, practiceFor } from "@/lib/coach/practices";
import { confirmed, usable } from "@/lib/coach/drives";
import { isPage, timed } from "@/lib/coach/journal";
import { byEvening } from "@/lib/coach/material";
import { toughReply } from "@/lib/coach/replies";
import { basedOn } from "@/lib/coach/timeline";
import { type CardText, moments, mostly, stepOrder, tomorrow } from "@/lib/coach/tally";
import { usePutDay, useRecords, useSession, useSettings } from "@/lib/data-provider";
import { addDays, type LocalDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";

/**
 * The card for a day, worked out from everything before it. Saved are only his focus, the practice, Done,
 * and what the AI said the evening before, in a field of its own.
 * Words from his entries are looked up each time, so a deleted entry is gone from here too.
 */
export function useCard(date: LocalDate): {
  /** `from`: which entries it goes by, in one line. */
  card: CardText & { note: string | null; from: string | null };
  saved: RecordOf<"daily_cards"> | undefined;
  /** What stands in his box in the evening: his own words, or the app's. The AI's are only offered. */
  ownFocus: string;
  /** The app's own line, which moves with what he saves in the evening. */
  ownRemember: string;
  /** False on the very first day, when there is nothing to go on. */
  worthShowing: boolean;
  save(fields: Partial<RecordOf<"daily_cards">>): Promise<unknown>;
  practice: Practice;
  practiceDone: boolean | null;
  /** One thing to do for how he feels, or the one he did. */
  todo: TodoNow;
} {
  const { timeZone } = useSettings();
  const every = useRecords("mood_checks");
  const situations = useRecords("situations");
  const wins = useRecords("wins");
  const goodThings = useRecords("good_things");
  const sprint = useRecords("sprints").findLast((s) => s.status === "active") ?? null;
  const cards = useRecords("daily_cards");
  const profiles = useRecords("profiles");
  const activities = useRecords("activities");
  const saved = cards.find((c) => c.local_date === date);
  // Once he is done with the card, a page about an earlier day changes only the next one.
  const checks = every.filter(
    (c) => !(saved?.done_at && isPage(c) && c.local_date < date && Date.parse(c.created_at) > Date.parse(saved.done_at)),
  );
  const putDay = usePutDay();

  // What he wrote to feel better can be about something bad, also when it did.
  // A page is about a whole day, so its first lines can be about anything.
  const goodChecks = timed(moments(checks)).filter((c) => c.side === "good" && c.note && !c.is_private && !c.review?.pattern);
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
  const most = mostly(checks, sprint, addDays(date, -1));
  const practice = saved?.practice ?? coach?.practice ?? practiceFor(most, cards, date);
  // What he felt today comes first, with what helps against it.
  const tough = checks.findLast((c) => c.local_date === date && c.side === "tough" && c.emotion && !c.is_private);
  const watch = tough
    ? { watch_emotion: tough.emotion!, watch_how: STEPS[toughReply(tough)?.now ?? stepOrder(checks)[0]].how }
    : coach && { watch_emotion: coach.emotion, watch_how: coach.how };
  return {
    card: {
      ...text,
      // Advice from before 24 December 2026 has no `feel` and no `remember`.
      ...(coach && { feel: coach.feel ?? text.feel, remember: coach.remember ?? text.remember, focus: coach.focus }),
      ...watch,
      ...(saved?.focus && { focus: saved.focus }),
      note: coach?.note ?? null,
      from: basedOn(byEvening(coach ? checks.filter((c) => coach.read.includes(c.id)) : checks, timeZone), date),
    },
    practice,
    practiceDone: saved?.practice_done ?? null,
    todo: todoNow({ checks, rows: activities, sprint, coach, mostly: most, practice, date }),
    saved,
    ownFocus: saved?.focus ?? text.focus,
    ownRemember: text.remember,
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
/** What he tapped and is not saved yet. One for the whole app, because he can answer in more than one place. */
let tapped: Tapped | null = null;
let stored: string | null = null;
const looking = new Set<() => void>();
/** Read each time, because signing out and other tabs change it too. The same object until it changes. */
const lastTapped = (): Tapped | null => {
  try {
    const now = localStorage.getItem(DID_KEY);
    if (now !== stored) {
      stored = now;
      tapped = now ? (JSON.parse(now) as Tapped) : null;
    }
  } catch {
    // No storage: what is in memory counts.
  }
  return tapped;
};
function keepTapped(next: Tapped | null) {
  tapped = next;
  try {
    const text = next && JSON.stringify(next);
    if (text) localStorage.setItem(DID_KEY, text);
    else localStorage.removeItem(DID_KEY);
    stored = text;
  } catch {
    // No storage: it waits for the sync until the app is reloaded.
  }
  looking.forEach((look) => look());
}
const watchTapped = (look: () => void) => {
  looking.add(look);
  return () => void looking.delete(look);
};
let saving: Tapped | null = null;

/**
 * Did it, not today, or not said yet. At once on this device, and for the others after a sync.
 * The reason is the same as for Done, below.
 */
export function useDidIt(date: LocalDate): [done: boolean | null, say: (done: boolean | null) => void] {
  const { sync, refresh } = useSession();
  const { save, practice, practiceDone } = useCard(date);
  const last = useSyncExternalStore(watchTapped, lastTapped, () => null);
  const mine = last?.date === date ? last : null;
  useEffect(() => {
    if (sync !== "synced" || !mine) return;
    // It goes on when this place closes, and only the first of several places saves.
    void refresh().then(async (fresh) => {
      if (!fresh || lastTapped() !== mine || saving === mine) return;
      saving = mine;
      try {
        await save({ practice: mine.practice, practice_done: mine.done });
        // Unless he tapped again meanwhile. That is saved next.
        if (lastTapped() === mine) keepTapped(null);
      } finally {
        saving = null;
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `save` is new on every render, and the rest decides
  }, [sync, mine]);
  return [mine ? mine.done : practiceDone, (done) => keepTapped({ date, practice, done })];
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
