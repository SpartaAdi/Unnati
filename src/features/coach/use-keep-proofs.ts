"use client";

import { useCallback } from "react";
import type { FoundProof } from "@/lib/coach/asks";
import { useFixedId, useStore } from "@/lib/data-provider";

/**
 * Saves the moments that show a level. One entry shows one level of an ability, so the id comes from both: neither a
 * second look nor his other device makes it two, and his "No, that wasn't it" stays.
 */
export function useKeepProofs() {
  const { all, put, isDeleted } = useStore();
  const fixedId = useFixedId();
  return useCallback(
    async (found: FoundProof[] | undefined, read: string[]) => {
      for (const { n, ability, level } of found ?? []) {
        const entry = read[n - 1];
        const id = await fixedId("proofs", `${entry}:${ability}`);
        if (isDeleted("proofs", id) || all("proofs").some((p) => p.id === id)) continue;
        await put("proofs", { id, ability, level, mood_check_id: entry, mine: null });
      }
    },
    [all, put, isDeleted, fixedId],
  );
}
