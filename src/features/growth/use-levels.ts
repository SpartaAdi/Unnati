"use client";

import { useMemo } from "react";
import { type AbilityNow, levelsNow } from "@/lib/coach/abilities";
import { useRecords, useSettings } from "@/lib/data-provider";
import { localDate } from "@/lib/day";
import { useNow } from "@/lib/use-now";

/** His abilities and where he stands with each, counted from his days. The two in focus come first. */
export function useLevels(): AbilityNow[] {
  const { timeZone } = useSettings();
  const now = useNow();
  const today = now && localDate(now, timeZone);
  const settings = useRecords("app_settings")[0];
  const sprint = useRecords("sprints").findLast((s) => s.status === "active") ?? null;
  const proofs = useRecords("proofs");
  const checks = useRecords("mood_checks");
  return useMemo(() => (today ? levelsNow({ settings, sprint, proofs, checks, today }) : []), [today, settings, sprint, proofs, checks]);
}
