"use client";

import { useCallback } from "react";
import type { Answers, Kind } from "@/lib/coach/asks";
import { type Made, type Material, stillThere } from "@/lib/coach/material";
import { coachingPaused } from "@/lib/coach/safety";
import { answering } from "@/lib/coach/who";
import { useSession, useSettings, useStore } from "@/lib/data-provider";
import { localDate } from "@/lib/day";
import { useAi } from "./coach-provider";

/** What is saved at this instant, for a request. */
export function useMaterial(): () => Material {
  const { all } = useStore();
  const { timeZone } = useSettings();
  return useCallback(
    () => {
      const settings = all("app_settings")[0];
      return {
        checks: all("mood_checks"),
        situations: all("situations"),
        sprint: all("sprints").findLast((s) => s.status === "active") ?? null,
        cards: all("daily_cards"),
        profiles: all("profiles"),
        activities: all("activities"),
        talk: all("talk"),
        facts: all("facts"),
        proofs: all("proofs"),
        traits: all("traits"),
        abilities: settings?.abilities ?? null,
        about: settings?.memory ?? null,
        reads: answering(settings, localDate(new Date(), timeZone)) !== "nobody",
        timeZone,
      };
    },
    [all, timeZone],
  );
}

/**
 * Asks about several days at once. Null without an answer, or when one of the entries is changed, gone or his alone by now.
 * With an answer, this device has just synced, so what it saves next replaces nothing it has not seen.
 */
export function useAskDays() {
  const { refresh } = useSession();
  const { on, ask } = useAi();
  const material = useMaterial();
  return useCallback(
    async <K extends Exclude<Kind, "tough" | "good" | "message">>(make: (all: Material) => Made<K> | null): Promise<{ answer: Answers[K]; made: Made<K> } | null> => {
      // His other device may have entries, or have taken some back.
      if (!on || !(await refresh())) return null;
      const then = material();
      const made = make(then);
      if (!made) return null;
      const words = JSON.stringify(made.ask);
      const answer = await ask(made.ask, () => JSON.stringify(make(material())?.ask) === words);
      if (!answer || !(await refresh())) return null;
      const now = material();
      return stillThere(made.read, now, then) && !coachingPaused(new Date(), now.timeZone, now.checks) ? { answer, made } : null;
    },
    [on, refresh, material, ask],
  );
}
