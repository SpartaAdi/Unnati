"use client";

import { useEffect } from "react";
import { ROOM_TO_WRITE } from "@/components/ui/long-text";
import { useRecords, useSettings, useStore } from "@/lib/data-provider";
import { soundsUnsafe } from "@/lib/coach/safety";
import { eveningDate } from "@/lib/day";
import type { TableName } from "@/lib/records";
import { clearDraft, draftNames, readDraft } from "@/lib/store/drafts";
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

/**
 * A deleted entry leaves no text behind, wherever it was deleted. An open box is left alone until it closes.
 * What he feared is saved then, also without a tap on Done: the page already said "Saved."
 */
export function CleanDrafts({ writing }: { writing: boolean }) {
  const checks = useRecords("mood_checks");
  const situations = useRecords("situations");
  const goodThings = useRecords("good_things");
  const wins = useRecords("wins");
  const { isDeleted, put } = useStore();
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
      if (kind === "meeting" && day && id !== day) clearDraft(name);
      const of = kind === "fear" && situations.find((s) => s.id === id);
      if (!of) continue;
      if (of.status !== "open") clearDraft(name);
      const draft = readDraft(name);
      const feared = draft?.text.trim();
      // Unsafe words stay in the box, where Done opens the help. So does what was changed on the other device since.
      if (!feared || soundsUnsafe(feared) || [...feared].length > ROOM_TO_WRITE || draft!.from !== (of.feared ?? "")) continue;
      void put("situations", { id: of.id, feared }).then(
        () => readDraft(name)?.text.trim() === feared && clearDraft(name),
        () => {}, // The draft is still there for the next time.
      );
    }
  }, [writing, checks, situations, goodThings, wins, isDeleted, put, day]);
  return null;
}
