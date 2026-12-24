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

/** Longer than this he does not wait for his morning card. */
const PATIENCE_MS = 4_000;

/**
 * For a morning after an evening that he skipped, or that went on after the advice was made: asks once more.
 * "reading": wait a moment. "late": it took too long, so the card he sees now must not change under his eyes.
 */
export function useFreshCard(day: LocalDate, wanted: boolean): "reading" | "late" | null {
  const { status, sync } = useSession();
  const { on } = useGemini();
  const material = useMaterial();
  const askCard = useAskCard();
  const checks = useRecords("mood_checks");
  const cards = useRecords("daily_cards");
  const [phase, setPhase] = useState<{ day: LocalDate; at: "reading" | "late" | "over" } | null>(null);
  const begun = phase?.day === day;
  const able = wanted && status === "ready" && on && sync !== "offline" && sync !== "signed_out" && !begun;

  /** Which entries to ask about, or nothing. */
  const entries = useMemo(() => {
    if (!able) return null;
    const all = material();
    const read = eveningRead(all, addDays(day, -1));
    const key = `${day} ${read.length} ${read[0]}`;
    return read.length && !freshFor(all, day) && mayAskCard(key) ? key : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- what `material` reads are these two
  }, [able, day, material, checks, cards]);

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
    void Promise.resolve().then(() => setPhase({ day, at: "reading" }));
    void atMost(PATIENCE_MS, asked).then((over) => setPhase({ day, at: over ? "over" : "late" }));
  }, [entries, day]);

  if (entries && !begun) return "reading";
  return begun && phase.at !== "over" ? phase.at : null;
}
