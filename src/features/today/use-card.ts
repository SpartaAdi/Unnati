"use client";

import { useEffect, useState } from "react";
import { useLevels } from "@/features/growth/use-levels";
import { type TodoNow, todoNow } from "@/lib/coach/activities";
import { STEPS } from "@/lib/coach/playbook";
import { isPage, timed } from "@/lib/coach/journal";
import { byEvening } from "@/lib/coach/material";
import { toughReply } from "@/lib/coach/replies";
import { basedOn } from "@/lib/coach/timeline";
import { type CardText, moments, mostly, stepOrder, tomorrow, usable } from "@/lib/coach/tally";
import { type Task, type TaskSaid, taskFor, taskSaid } from "@/lib/coach/task";
import { usePutDay, useRecords, useSession, useSettings } from "@/lib/data-provider";
import { addDays, type LocalDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";

/**
 * The card for a day, worked out from everything before it. Saved are only a task of his own, what he said about it,
 * Done, and what the AI said the evening before, in a field of its own.
 * Words from his entries are looked up each time, so a deleted entry is gone from here too.
 */
export function useCard(date: LocalDate): {
  /** `from`: which entries it goes by, in one line. */
  card: CardText & { note: string | null; from: string | null };
  saved: RecordOf<"daily_cards"> | undefined;
  /** The one thing of that day: his, the AI's, or one of the app's. */
  task: Task;
  /** Nobody but the app thought of it, so it is written down once he says something about it. */
  appsTask: boolean;
  said: TaskSaid | null;
  /** The app's own line, which moves with what he saves in the evening. */
  ownRemember: string;
  /** False on the very first day, when there is nothing to go on. */
  worthShowing: boolean;
  save(fields: Partial<RecordOf<"daily_cards">>): Promise<unknown>;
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
  const care = useLevels().find((a) => a.needsCare)?.ability ?? null;
  const activities = useRecords("activities");
  const evenings = useRecords("evenings");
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
    today: addDays(date, -1),
  });
  const coach = usable(saved?.coach, checks) ? saved!.coach! : null;
  const most = mostly(checks, sprint, addDays(date, -1));
  // What he felt today comes first, with what helps against it.
  const tough = checks.findLast((c) => c.local_date === date && c.side === "tough" && c.emotion && !c.is_private);
  const watch = tough
    ? { watch_emotion: tough.emotion!, watch_how: STEPS[toughReply(tough)?.now ?? stepOrder(checks)[0]].how }
    : coach && { watch_emotion: coach.emotion, watch_how: coach.how };
  return {
    card: {
      ...text,
      // Advice from before 24 December 2026 has no `feel` and no `remember`.
      ...(coach && { feel: coach.feel ?? text.feel, remember: coach.remember ?? text.remember }),
      ...watch,
      note: coach?.note ?? null,
      from: basedOn(byEvening(coach ? checks.filter((c) => coach.read.includes(c.id)) : checks, timeZone), date),
    },
    task: taskFor({ saved, coach, sprint, pattern: most, date, care }),
    appsTask: !saved?.focus?.trim() && !coach?.focus?.trim(),
    said: taskSaid(saved),
    todo: todoNow({ checks, rows: activities, sprint, coach, mostly: most, date }),
    saved,
    ownRemember: text.remember,
    worthShowing: !!saved || !!sprint || [...checks, ...goodThings, ...evenings].some((e) => e.local_date < date),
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
