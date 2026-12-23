"use client";

import { useGemini } from "@/features/coach/coach-provider";
import { weekToShow } from "@/lib/coach/week";
import { useRecords, useSettings } from "@/lib/data-provider";
import type { LocalDate } from "@/lib/day";
import { useNow } from "@/lib/use-now";

/** The Sunday that "Your week" looks back from, or null: too little written, or a day with a private entry. */
export function useWeek(): LocalDate | null {
  const now = useNow();
  const { timeZone } = useSettings();
  const checks = useRecords("mood_checks");
  const evenings = useRecords("evenings");
  const { paused } = useGemini();
  return now && !paused ? weekToShow(now, timeZone, checks, evenings) : null;
}
