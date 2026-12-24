"use client";

import { useEffect } from "react";
import { useRecords, useSettings, useStore } from "@/lib/data-provider";
import { eveningDate } from "@/lib/day";
import type { TableName } from "@/lib/records";
import { clearDraft, draftNames } from "@/lib/store/drafts";
import { tidySetup } from "@/lib/store/setup";
import { useNow } from "@/lib/use-now";

/** Which entry an unfinished text belongs to, from its name: "entry:<id>". */
const BELONGS: Record<string, TableName> = {
  entry: "mood_checks",
  say: "situations",
  do: "situations",
  outcome: "situations",
  fear: "situations",
  good: "good_things",
  win: "wins",
};

/** A deleted entry leaves no text behind, wherever it was deleted. An open box is left alone until it closes. */
export function CleanDrafts({ writing }: { writing: boolean }) {
  const checks = useRecords("mood_checks");
  const situations = useRecords("situations");
  const goodThings = useRecords("good_things");
  const wins = useRecords("wins");
  const { isDeleted } = useStore();
  const { timeZone } = useSettings();
  const now = useNow();
  const day = now && eveningDate(now, timeZone);
  useEffect(() => {
    if (day) tidySetup(day);
  }, [day]);
  useEffect(() => {
    if (writing || document.querySelector("dialog[open]")) return;
    for (const name of draftNames()) {
      const [kind, id] = name.split(":");
      if (id && BELONGS[kind] && isDeleted(BELONGS[kind], id)) clearDraft(name);
    }
  }, [writing, checks, situations, goodThings, wins, isDeleted]);
  return null;
}
