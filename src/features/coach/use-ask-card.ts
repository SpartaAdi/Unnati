"use client";

import { useCallback } from "react";
import { useKeepLines } from "@/features/talk/use-keep-lines";
import { type EveningAnswer, MOST_GROW } from "@/lib/coach/asks";
import { usable } from "@/lib/coach/drives";
import { eveningAsk, eveningRead, type Material } from "@/lib/coach/material";
import { useFixedId, usePutDay } from "@/lib/data-provider";
import { addDays, type LocalDate } from "@/lib/day";
import { useAskDays, useMaterial } from "./use-ask-days";

const cardOf = (all: Material, day: LocalDate) => all.cards.find((c) => c.local_date === day);

/** What the AI said for a day, if it still goes by everything written before that day. */
export function freshFor(all: Material, day: LocalDate): EveningAnswer | null {
  const had = cardOf(all, day)?.coach;
  if (!had?.remember || !usable(had, all.checks)) return null;
  // The same entries, whatever their order: a page from his journal can be moved to another day.
  const [now, then] = [eveningRead(all, addDays(day, -1)), had.read].map((ids) => ids.toSorted().join());
  return now === then ? had : null;
}

/**
 * Asks for the advice for `day` and puts it on that day's card, or gives back what is there already.
 * It lands by itself, however late, and never touches his own focus.
 */
export function useAskCard() {
  const askDays = useAskDays();
  const material = useMaterial();
  const putDay = usePutDay();
  const keep = useKeepLines();
  const fixedId = useFixedId();
  return useCallback(
    async (day: LocalDate): Promise<EveningAnswer | null> => {
      const had = freshFor(material(), day);
      if (had) return had;
      // Looked at again after the sync: on the other device he can have read the card, or it has asked meanwhile.
      const needless = (all: Material) => !!cardOf(all, day)?.done_at || !!freshFor(all, day);
      const got = await askDays((all) => (needless(all) ? null : eveningAsk(all, addDays(day, -1))));
      if (!got) return freshFor(material(), day);
      const { grow, ...advice } = got.answer;
      const { ask, read } = got.made;
      const coach = { ...advice, read };
      await putDay("daily_cards", day, {
        coach,
        ...(cardOf(material(), day)?.practice_done == null && { practice: coach.practice }),
      });
      if (grow) {
        // Three places for each evening: neither a second look nor his other device makes it more.
        const places = await Promise.all(Array.from({ length: MOST_GROW }, (_, i) => fixedId("facts", `${day}:${i}`)));
        await keep(grow.filter((line) => line.part !== "short"), { lines: ask.lines.length, read }, places);
      }
      return coach;
    },
    [askDays, material, putDay, keep, fixedId],
  );
}
