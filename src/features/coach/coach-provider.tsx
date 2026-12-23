"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { askCoach, type Got } from "@/lib/coach/ask";
import type { Answers, AskOf, Kind } from "@/lib/coach/asks";
import { countAsk, type Meter, meter, noteAnswer } from "@/lib/coach/meter";
import { coachingPaused } from "@/lib/coach/safety";
import { useRecords, useSession, useSettings, useStore } from "@/lib/data-provider";
import { localDate } from "@/lib/day";
import { useNow } from "@/lib/use-now";

export interface Gemini {
  state: "not_asked" | "yes" | "no";
  /** He said yes, and there is no private entry today. */
  on: boolean;
  /** A private entry today: no advice, and nothing is asked. */
  paused: boolean;
  /** His answer to "Let Gemini read my words?". Yes counts from this moment. */
  answer(yes: boolean): Promise<void>;
  /**
   * Null without an answer, for any reason at all. `still` runs once, right before it sends, and must look
   * again whether these words may go: he can have changed, kept or deleted them a moment ago.
   */
  ask<K extends Kind>(ask: AskOf<K>, still: () => boolean): Promise<Answers[K] | null>;
  /** The same for an invented entry. It needs no yes, because nothing in it is his. */
  tryOut<K extends Kind>(ask: AskOf<K>): Promise<Got<K>>;
  last: Meter["last"];
  connected: boolean;
}
const GeminiContext = createContext<Gemini | null>(null);
export const NOT_CONNECTED = "Not connected yet. The app uses its own advice.";
const UNKNOWN: Meter = { last: null, connected: false };

export function CoachProvider({ children }: { children: React.ReactNode }) {
  const { timeZone, geminiSince, geminiAnswered, change } = useSettings();
  const { refresh } = useSession();
  const checks = useRecords("mood_checks");
  const { all } = useStore();
  const now = useNow();
  const [seen, setSeen] = useState<Meter | null>(null);
  // `now` is null until the page runs in a browser, where the count is kept.
  const { last, connected } = seen ?? (now ? meter() : UNKNOWN);

  const send = useCallback(
    async <K extends Kind>(ask: AskOf<K>, example: boolean, lastLook: () => readonly string[] | null): Promise<Got<K>> => {
      if (!countAsk(localDate(new Date(), timeZone), example)) return { answer: null, why: "failed" };
      const got = await askCoach(ask, lastLook);
      if (got.why === "stopped") return got;
      noteAnswer(got.why ?? "ok");
      setSeen(meter());
      return got;
    },
    [timeZone],
  );

  const ready = !!now;
  const paused = !!now && coachingPaused(now, timeZone, checks);

  const value = useMemo(
    (): Gemini => ({
      state: !geminiAnswered ? "not_asked" : geminiSince ? "yes" : "no",
      on: !!geminiSince && ready && !paused,
      paused,
      last,
      connected,
      async answer(yes) {
        const at = new Date().toISOString();
        await change({ gemini_since: yes ? (geminiSince ?? at) : null, gemini_answered_at: at });
      },
      async ask(ask, still) {
        const lastLook = () => {
          const saved = all("app_settings")[0];
          const allowed = !!saved?.gemini_since && !coachingPaused(new Date(), timeZone, all("mood_checks"));
          return allowed && still() ? (saved.hidden_names ?? []) : null;
        };
        // His No, or a private entry, can be waiting on the other device. Unless we know, nothing goes.
        if (!(await refresh())) return null;
        return (await send(ask, false, lastLook)).answer;
      },
      tryOut: (ask) => send(ask, true, () => []),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `change` is new on every render, and does the same
    [geminiAnswered, geminiSince, ready, paused, timeZone, last, connected, all, send, refresh],
  );
  return <GeminiContext value={value}>{children}</GeminiContext>;
}

export function useGemini(): Gemini {
  const gemini = useContext(GeminiContext);
  if (!gemini) throw new Error("useGemini needs CoachProvider");
  return gemini;
}
