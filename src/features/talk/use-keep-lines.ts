"use client";

import { useCallback } from "react";
import { asFacts, type FoundFact } from "@/lib/coach/facts";
import type { Made } from "@/lib/coach/material";
import { useStore } from "@/lib/data-provider";

/** The request that the lines answer: how many entries went along, and which texts were read. */
type Read = { lines: number; read: Made<"evening">["read"] };

/**
 * Saves the lines the AI found, as new ones for him to look at: only those whose words stand in what he wrote.
 * `places`: the only rows they may take. A row that is there already, or that he deleted, stays as it is.
 */
export function useKeepLines() {
  const { all, put, isDeleted } = useStore();
  return useCallback(async (found: FoundFact[], { lines: entries, read }: Read, places?: string[]): Promise<{ added: number; lost: number }> => {
    const [checks, talk, settings] = [all("mood_checks"), all("talk"), all("app_settings")[0]];
    const { lines, lost } = asFacts(
      found,
      {
        about: settings?.memory ? [{ table: "app_settings", id: settings.id, text: settings.memory }] : [],
        told: read.slice(entries).map((id) => ({ table: "talk", id, text: talk.find((t) => t.id === id)?.answer ?? "" })),
        entry: read.slice(0, entries).map((id) => ({ table: "mood_checks", id, text: checks.find((c) => c.id === id)?.note ?? "" })),
      },
      all("facts"),
    );
    const free = places?.filter((id) => !isDeleted("facts", id) && !all("facts").some((f) => f.id === id));
    const kept = lines.slice(0, free?.length);
    for (const [i, line] of kept.entries()) await put("facts", { ...(free && { id: free[i] }), ...line, mine: null, until: null });
    return { added: kept.length, lost };
  }, [all, put, isDeleted]);
}
