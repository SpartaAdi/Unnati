"use client";

import { useCallback } from "react";
import type { EveningAnswer } from "@/lib/coach/asks";
import { usable } from "@/lib/coach/drives";
import { eveningAsk, eveningRead, type Material } from "@/lib/coach/material";
import { usePutDay } from "@/lib/data-provider";
import { addDays, type LocalDate } from "@/lib/day";
import { useAskDays, useMaterial } from "./use-ask-days";

const cardOf = (all: Material, day: LocalDate) => all.cards.find((c) => c.local_date === day);

/** What Gemini said for a day, if it still goes by everything written before that day. */
export function freshFor(all: Material, day: LocalDate): EveningAnswer | null {
  const had = cardOf(all, day)?.coach;
  if (!had?.remember || !usable(had, all.checks)) return null;
  return eveningRead(all, addDays(day, -1)).join() === had.read.join() ? had : null;
}

/**
 * Asks for the advice for `day` and puts it on that day's card, or gives back what is there already.
 * It lands by itself, however late, and never touches his own focus.
 */
export function useAskCard() {
  const askDays = useAskDays();
  const material = useMaterial();
  const putDay = usePutDay();
  return useCallback(
    async (day: LocalDate): Promise<EveningAnswer | null> => {
      const had = freshFor(material(), day);
      if (had) return had;
      // Looked at again after the sync: on the other device he can have read the card, or it has asked meanwhile.
      const needless = (all: Material) => !!cardOf(all, day)?.done_at || !!freshFor(all, day);
      const got = await askDays((all) => (needless(all) ? null : eveningAsk(all, addDays(day, -1))));
      if (!got) return freshFor(material(), day);
      const coach = { ...got.answer, read: got.made.read };
      await putDay("daily_cards", day, {
        coach,
        ...(cardOf(material(), day)?.practice_done == null && { practice: coach.practice }),
      });
      return coach;
    },
    [askDays, material, putDay],
  );
}
