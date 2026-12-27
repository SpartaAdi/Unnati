"use client";

import { useEffect } from "react";
import { ROOM_TO_WRITE } from "@/components/ui/long-text";
import { useRecords, useSettings, useStore } from "@/lib/data-provider";
import { soundsUnsafe } from "@/lib/coach/safety";
import { eveningDate } from "@/lib/day";
import type { TableName } from "@/lib/records";
import { clearDraft, draftNames, readDraft, writeDraft } from "@/lib/store/drafts";
import { tidySetup } from "@/lib/store/setup";
import { useNow } from "@/lib/use-now";

/** Which entry an unfinished text belongs to, from its name: "entry:<id>", or "todo:<id>:walk". */
const BELONGS: Record<string, TableName> = {
  entry: "mood_checks",
  feeling: "mood_checks",
  say: "situations",
  do: "situations",
  outcome: "situations",
  fear: "situations",
  good: "good_things",
  win: "wins",
  todo: "mood_checks",
  talk: "talk",
  told: "talk",
  line: "facts",
};
const MORE = "tell-more";
/** An activity for the day, and what he feared before a meeting, go with their day. */
const isDay = (id: string) => /^\d{4}-\d\d-\d\d$/.test(id);

/**
 * A deleted entry leaves no text behind, wherever it was deleted. An open box is left alone until it closes.
 * What he feared is saved then, also without a tap on Done: the page already said "Saved."
 */
export function CleanDrafts({ writing }: { writing: boolean }) {
  const checks = useRecords("mood_checks");
  const situations = useRecords("situations");
  const goodThings = useRecords("good_things");
  const wins = useRecords("wins");
  const activities = useRecords("activities");
  const talk = useRecords("talk");
  const over = !!useRecords("app_settings")[0]?.onboarded_at;
  const facts = useRecords("facts");
  const { isDeleted, put, remove } = useStore();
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
      if (day && (kind === "meeting" || (kind === "todo" && isDay(id))) && id !== day) clearDraft(name);
      const asked = kind === "talk" && talk.find((t) => t.id === id);
      // He answered it on the other device.
      if (asked && asked.answer) clearDraft(name);
      // He ended the talk there, and half an answer is still here: it waits under "Tell me more".
      else if (asked && over && !readDraft(MORE)) {
        writeDraft(MORE, { text: `${asked.question}\n${readDraft(name)?.text ?? ""}`, from: "" });
        clearDraft(name);
      }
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
  }, [writing, checks, situations, goodThings, wins, talk, facts, over, isDeleted, put, day]);
  useEffect(() => {
    // Deleted by the older app, which does not know this table, or on a device that had not seen the row yet.
    for (const { id, mood_check_id: entry } of activities) if (entry && isDeleted("mood_checks", entry)) void remove("activities", id).catch(() => {});
  }, [checks, activities, isDeleted, remove]);
  return null;
}
