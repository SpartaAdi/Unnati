"use client";

import { useEffect } from "react";
import type { Origin } from "@/lib/coach/drives";
import { orphans } from "@/lib/coach/facts";
import { useRecords, useStore } from "@/lib/data-provider";

/**
 * A deleted text leaves no line behind, wherever it was deleted. Only what is known to be gone counts: on a new
 * phone the lines can be here before the entries they came from.
 */
export function TidyProfile() {
  const facts = useRecords("facts");
  const talk = useRecords("talk");
  const checks = useRecords("mood_checks");
  const settings = useRecords("app_settings")[0];
  const { isDeleted, remove } = useStore();
  useEffect(() => {
    const isGone = ({ table, id }: Origin) =>
      table === "app_settings"
        ? settings?.id === id && (settings.memory === null || settings.memory === "")
        : isDeleted(table, id) || (table === "talk" && talk.some((t) => t.id === id && !t.answer));
    for (const id of orphans(facts, isGone)) void remove("facts", id).catch(() => {});
  }, [facts, talk, checks, settings, isDeleted, remove]);
  return null;
}
