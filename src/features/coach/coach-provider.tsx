"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { askCoach, type Got } from "@/lib/coach/ask";
import type { Answers, AskOf, Kind } from "@/lib/coach/asks";
import { countAsk, type Meter, meter, noteAnswer } from "@/lib/coach/meter";
import { coachingPaused } from "@/lib/coach/safety";
import { AI_NAME, answering, choose, emptyNow, type Who } from "@/lib/coach/who";
import { useRecords, useSession, useSettings, useStore } from "@/lib/data-provider";
import { localDate } from "@/lib/day";
import type { Ai } from "@/lib/records";
import { useNow } from "@/lib/use-now";

export interface Coach {
  /** Who answers him today. */
  who: Who;
  /** Someone answers, and there is no private entry today. */
  on: boolean;
  /** A private entry today: no advice, and nothing is asked. */
  paused: boolean;
  /** From now on, until he chooses again. */
  choose(who: Who): Promise<void>;
  /**
   * Null without an answer, for any reason at all. `still` runs right before it sends, and must look
   * again whether these words may go: he can have changed, kept or deleted them a moment ago.
   */
  ask<K extends Kind>(ask: AskOf<K>, still: () => boolean): Promise<Answers[K] | null>;
  /** The same for an invented entry. */
  tryOut<K extends Kind>(ask: AskOf<K>): Promise<Got<K>>;
  /** How it went with each AI on this device. */
  seen: Meter;
}
const CoachContext = createContext<Coach | null>(null);
export const notConnected = (who: Who) => `${who === "nobody" ? "Nothing" : AI_NAME[who]} is connected yet. The app uses its own advice.`;
/** The one who reads now: Gemini, as long as Claude is chosen but not connected. */
export const reader = (who: Who, seen: Meter): Who =>
  who === "claude" && seen.claude && !seen.claude.connected && seen.gemini?.connected ? "gemini" : who;
const UNKNOWN: Meter = {};

export function CoachProvider({ children }: { children: React.ReactNode }) {
  const { timeZone, change } = useSettings();
  const { refresh } = useSession();
  const checks = useRecords("mood_checks");
  const settings = useRecords("app_settings")[0];
  const { all } = useStore();
  const now = useNow();
  const [noted, setNoted] = useState<Meter | null>(null);
  // `now` is null until the page runs in a browser, where the count is kept.
  const seen = noted ?? (now ? meter() : UNKNOWN);

  /**
   * The one he chose, else Gemini in Claude's place: at once when Claude is not connected, and until the next
   * credit when this one is used up. `may` looks right before each request goes, also before the second.
   */
  const send = useCallback(
    async <K extends Kind>(ask: AskOf<K>, example: boolean, still: () => boolean): Promise<Got<K>> => {
      const today = () => localDate(new Date(), timeZone);
      const saved = () => all("app_settings")[0];
      const from = async (ai: Ai, chosen: Ai): Promise<Got<K>> => {
        const may = () => answering(saved(), today()) === chosen && still();
        const got = await askCoach(ask, ai, today(), may);
        if (got.why === "stopped") return got;
        noteAnswer(ai, got.why ?? "ok");
        setNoted(meter());
        return got;
      };
      const who = answering(saved(), today());
      if (who === "nobody" || !countAsk(today(), example)) return { answer: null, why: "failed" };
      const got = await from(who, who);
      if (who === "gemini") return got;
      if (got.why === "no_key") return from("gemini", "claude");
      if (got.why !== "empty") return got;
      // Unless he has switched meanwhile, here or on the other device.
      if (answering(saved(), today()) === "claude")
        await change(emptyNow({ settings: saved(), uses: all("ai_use"), today: today() }));
      return from("gemini", "gemini");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `change` is new on every render, and does the same
    [timeZone, all],
  );

  const today = now && localDate(now, timeZone);
  const who = today ? answering(settings, today) : "nobody";
  const paused = !!now && coachingPaused(now, timeZone, checks);

  const value = useMemo(
    (): Coach => ({
      who,
      on: who !== "nobody" && !paused,
      paused,
      seen,
      async choose(next) {
        await change(choose(next, all("app_settings")[0], new Date().toISOString()));
      },
      async ask(ask, still) {
        // His "Nobody", or a private entry, can be waiting on the other device. Unless we know, nothing goes.
        if (!(await refresh())) return null;
        return (await send(ask, false, () => !coachingPaused(new Date(), timeZone, all("mood_checks")) && still())).answer;
      },
      tryOut: (ask) => send(ask, true, () => true),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
    [who, paused, timeZone, seen, all, send, refresh],
  );
  return <CoachContext value={value}>{children}</CoachContext>;
}

export function useAi(): Coach {
  const coach = useContext(CoachContext);
  if (!coach) throw new Error("useAi needs CoachProvider");
  return coach;
}
