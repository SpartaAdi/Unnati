"use client";

import { useRecords } from "./data-provider";
import type { Everything } from "./progress";

/** What the counts in `progress.ts` are made of. */
export const useEverything = (): Everything => ({
  mood_checks: useRecords("mood_checks"),
  situations: useRecords("situations"),
  good_things: useRecords("good_things"),
  wins: useRecords("wins"),
  evenings: useRecords("evenings"),
  daily_cards: useRecords("daily_cards"),
  activities: useRecords("activities"),
});
