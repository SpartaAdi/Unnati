"use client";

import { useCallback } from "react";
import { refused } from "@/lib/coach/drives";
import { asFacts, type FoundFact } from "@/lib/coach/facts";
import type { Made } from "@/lib/coach/material";
import { useStore } from "@/lib/data-provider";

/** Lines that were saved on this device since the app was opened. */
const fromHere = new Set<string>();
export const isFromHere = (id: string) => fromHere.has(id);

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
      // What he refused in Growth, before his profile had lines of its own.
      refused(all("profiles")).map((r) => r.thought),
    );
    const free = places?.filter((id) => !isDeleted("facts", id) && !all("facts").some((f) => f.id === id));
    const kept = lines.slice(0, free?.length);
    for (const [i, line] of kept.entries()) {
      const id = free?.[i] ?? crypto.randomUUID();
      fromHere.add(id);
      await put("facts", { id, ...line, mine: null, until: null });
    }
    return { added: kept.length, lost };
  }, [all, put, isDeleted]);
}
