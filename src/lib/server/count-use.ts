import { createClient } from "@supabase/supabase-js";
import { addDays, localDate } from "../day";
import type { Ai } from "../records";

const PATIENCE_MS = 3_000;

/** His day, as his device sees it. A day that can't be today anywhere is not believed. */
export function dayFrom(header: string | null, now = new Date()): string {
  const here = localDate(now, "UTC");
  return header && [addDays(here, -1), here, addDays(here, 1)].includes(header) ? header : here;
}

/** Adds what an answer cost to that day, in his name. Never throws: a count is not worth his reply. */
export async function countUse(token: string, day: string, ai: Ai, micros: number): Promise<void> {
  try {
    await createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { authorization: `Bearer ${token}` } },
    })
      .rpc("add_ai_use", { p_day: day, p_ai: ai, p_micros: micros })
      .abortSignal(AbortSignal.timeout(PATIENCE_MS));
  } catch {
    // He can set the counter right in Me.
  }
}
