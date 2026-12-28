"use client";

import { hasBegun, reviewOn, sundayNow } from "@/lib/coach/sunday";
import { rowOf } from "@/lib/coach/week";
import { usePutDay, useRecords, useSettings, useStore } from "@/lib/data-provider";
import type { LocalDate } from "@/lib/day";
import { daysHere } from "@/lib/progress";
import type { ContentOf } from "@/lib/records";
import { useEverything } from "@/lib/use-everything";
import { useNow } from "@/lib/use-now";

export type Week = NonNullable<ContentOf<"profiles">["week"]>;

/** The Sunday he can look back from now, until he has done it or Tuesday is over. */
export function useReview(): { sunday: LocalDate; begun: boolean } | null {
  const now = useNow();
  const { timeZone } = useSettings();
  const everything = useEverything();
  const talk = useRecords("talk");
  const profiles = useRecords("profiles");
  const sunday = now && reviewOn(now, timeZone);
  if (!sunday || rowOf(profiles, sunday)?.week?.done || !hasBegun(daysHere(everything, timeZone), sunday)) return null;
  return { sunday, begun: sundayNow(talk, sunday).begun };
}

/** One row for each Sunday, the same on all his devices. */
export function useSaveWeek(sunday: LocalDate) {
  const { all } = useStore();
  const putDay = usePutDay();
  return async (fields: Partial<Week>) => {
    await putDay("profiles", sunday, { week: { ...rowOf(all("profiles"), sunday)?.week, ...fields } });
  };
}
