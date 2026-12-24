"use client";

import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { useGemini } from "@/features/coach/coach-provider";
import { freshFor, useAskCard } from "@/features/coach/use-ask-card";
import { useMaterial } from "@/features/coach/use-ask-days";
import { atMost } from "@/lib/at-most";
import { eveningRead } from "@/lib/coach/material";
import { mayAskCard, noteCard } from "@/lib/coach/meter";
import { useRecords, useSession } from "@/lib/data-provider";
import { addDays, type LocalDate } from "@/lib/day";
import { useNow } from "@/lib/use-now";
import { useVisible } from "@/lib/use-visible";

/** Longer than this he does not wait for his morning card. */
const PATIENCE_MS = 4_000;

/**
 * For a morning after an evening that he skipped, or that went on after the advice was made: asks once more.
 * Without an answer it tries again later, and only while the app is on the screen.
 * "reading": wait a moment. "late": it takes too long, so the app's own card has to do. Null: nothing is being asked.
 */
export function useFreshCard(day: LocalDate, wanted: boolean): "reading" | "late" | null {
  const { status, sync } = useSession();
  const { on } = useGemini();
  const now = useNow();
  const visible = useVisible();
  const material = useMaterial();
  const askCard = useAskCard();
  const checks = useRecords("mood_checks");
  const cards = useRecords("daily_cards");
  const [asking, setAsking] = useState<{ day: LocalDate; at: "reading" | "late" } | null>(null);
  const running = asking?.day === day;
  const able = wanted && visible && status === "ready" && on && sync !== "offline" && sync !== "signed_out" && !running;

  /** Which entries to ask about, or nothing. */
  const entries = useMemo(() => {
    if (!able || !now) return null;
    const all = material();
    const read = eveningRead(all, addDays(day, -1));
    const key = `${day} ${read.length} ${read[0]}`;
    return read.length && !freshFor(all, day) && mayAskCard(key, now) ? key : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- what `material` reads are these two
  }, [able, now, day, material, checks, cards]);

  const ask = useEffectEvent(() =>
    askCard(day).then(
      () => true,
      () => true,
    ),
  );
  useEffect(() => {
    if (!entries) return;
    noteCard(entries);
    const asked = ask();
    const mine = (next: { day: LocalDate; at: "late" } | null) => setAsking((s) => (s?.day === day ? next : s));
    void Promise.resolve().then(() => setAsking({ day, at: "reading" }));
    void atMost(PATIENCE_MS, asked).then(async (over) => {
      if (!over) mine({ day, at: "late" });
      await asked;
      mine(null);
    });
  }, [entries, day]);

  return entries ? "reading" : running ? asking.at : null;
}
