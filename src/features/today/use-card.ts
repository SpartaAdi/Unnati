"use client";

import { type CardText, tomorrow } from "@/lib/coach/tally";
import { usePutDay, useRecords } from "@/lib/data-provider";
import { addDays, type LocalDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";

/** The card for a day: the saved one, or one worked out now from everything before it. */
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
  const card: CardText = {
    feel: saved?.feel ?? text.feel,
    remember: saved?.remember ?? text.remember,
    watch_emotion: saved?.watch_emotion ?? text.watch_emotion,
    watch_how: saved?.watch_how ?? text.watch_how,
    focus: saved?.focus ?? text.focus,
  };
  return {
    card: { ...card, note: saved?.do_line ?? null },
    saved,
    worthShowing: !!saved || !!sprint || [...checks, ...goodThings].some((e) => e.local_date < date),
    save: (fields) => putDay("daily_cards", date, { ...card, ...fields }),
  };
}
