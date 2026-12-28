"use client";

import { useEffect } from "react";
import type { Origin } from "@/lib/coach/origin";
import { orphans } from "@/lib/coach/facts";
import { useRecords, useSession, useStore } from "@/lib/data-provider";

/**
 * A deleted text leaves no line and no level behind, wherever it was deleted. Only what is known to be gone counts: on a new
 * phone the lines can be here before the entries they came from. An answer that was put aside as hard is not gone.
 */
export function TidyProfile() {
  const facts = useRecords("facts");
  const talk = useRecords("talk");
  const checks = useRecords("mood_checks");
  const proofs = useRecords("proofs");
  const settings = useRecords("app_settings")[0];
  const { isDeleted, remove } = useStore();
  const { sync } = useSession();
  useEffect(() => {
    const isGone = ({ table, id }: Origin) =>
      table === "app_settings"
        ? sync === "synced" && settings?.id === id && !settings.memory
        : isDeleted(table, id);
    for (const id of orphans(facts, isGone)) void remove("facts", id).catch(() => {});
    for (const { id, mood_check_id } of proofs)
      if (mood_check_id && isDeleted("mood_checks", mood_check_id)) void remove("proofs", id).catch(() => {});
  }, [facts, proofs, talk, checks, settings, sync, isDeleted, remove]);
  return null;
}
