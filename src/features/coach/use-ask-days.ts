"use client";

import { useCallback } from "react";
import type { Answers, Read } from "@/lib/coach/asks";
import { type Made, type Material, maySend } from "@/lib/coach/material";
import { coachingPaused } from "@/lib/coach/safety";
import { useSession, useSettings, useStore } from "@/lib/data-provider";
import { useGemini } from "./coach-provider";

/** What is saved at this instant, for a request. */
export function useMaterial(): () => Material {
  const { all } = useStore();
  const { timeZone } = useSettings();
  return useCallback(
    () => ({
      checks: all("mood_checks"),
      situations: all("situations"),
      sprint: all("sprints").findLast((s) => s.status === "active") ?? null,
      cards: all("daily_cards"),
      since: all("app_settings")[0]?.gemini_since ?? null,
      timeZone,
    }),
    [all, timeZone],
  );
}

/**
 * Asks about several days at once. Null without an answer, or when one of the entries is gone or his alone by now.
 * With an answer, this device has just synced, so what it saves next replaces nothing it has not seen.
 */
export function useAskDays() {
  const { refresh } = useSession();
  const { on, ask } = useGemini();
  const material = useMaterial();
  return useCallback(
    async <K extends "evening" | "week">(make: (all: Material) => Made<K> | null): Promise<(Answers[K] & Read) | null> => {
      // His other device may have entries, or have taken some back.
      if (!on || !(await refresh())) return null;
      const made = make(material());
      if (!made) return null;
      const lines = JSON.stringify(made.ask.lines);
      const answer = await ask(made.ask, () => JSON.stringify(make(material())?.ask.lines) === lines);
      if (!answer || !(await refresh())) return null;
      const { checks, since, timeZone } = material();
      const still = made.read.every((id) => checks.some((c) => c.id === id && maySend(c, since)));
      return still && !coachingPaused(new Date(), timeZone, checks) ? { ...answer, read: made.read } : null;
    },
    [on, refresh, material, ask],
  );
}
