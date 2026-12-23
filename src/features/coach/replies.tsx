"use client";

import { createContext, useCallback, useContext, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { useCoach } from "@/features/write/use-coach";
import { goodAsk, type Material, maySend, toughAsk } from "@/lib/coach/material";
import { addWaiting, dropWaiting, helpOwed, oweHelp, tried, waitingReplies } from "@/lib/coach/meter";
import { useSession, useSettings, useStore } from "@/lib/data-provider";
import { localDate } from "@/lib/day";
import { useHelp } from "@/lib/help-context";
import type { RecordOf } from "@/lib/records";
import { useGemini } from "./coach-provider";

type Check = RecordOf<"mood_checks">;
interface Replies {
  /** Asks for a reply to an entry that was just saved. True if it can be here in a moment. */
  start(entry: Check, options?: { dangerOnly?: boolean }): boolean;
  waiting(id: string): boolean;
  /** Gemini saw danger. Help opens as soon as he is not in the middle of writing. */
  danger(): void;
}
const RepliesContext = createContext<Replies | null>(null);
/** Coming back to the app asks again, but not each time he changes windows. */
const GAP_MS = 60_000;

/**
 * Gets the replies, also after the app was closed or offline in between. Only the device that wrote an
 * entry asks about it, so two open devices never ask twice.
 */
export function RepliesProvider({ children }: { children: React.ReactNode }) {
  const { status, sync } = useSession();
  const { timeZone } = useSettings();
  const { all } = useStore();
  const { on, ask } = useGemini();
  const { attach } = useCoach();
  const help = useHelp();
  /** The words that are being asked about, by entry. */
  const asking = useRef(new Map<string, string>());
  const lately = useRef(new Map<string, number>());
  const [flying, setFlying] = useState<readonly string[]>([]);
  const [owed, setOwed] = useState(helpOwed);

  const material = useCallback(
    (): Material => ({
      checks: all("mood_checks"),
      situations: all("situations"),
      sprint: all("sprints").findLast((s) => s.status === "active") ?? null,
      cards: all("daily_cards"),
      since: all("app_settings")[0]?.gemini_since ?? null,
      timeZone,
    }),
    [all, timeZone],
  );

  const danger = useCallback(() => {
    oweHelp(true);
    setOwed(true);
  }, []);

  const run = useCallback(
    async (id: string) => {
      const now = material();
      const entry = now.checks.find((c) => c.id === id);
      const date = localDate(new Date(), timeZone);
      const made = entry && (entry.side === "good" ? goodAsk(entry, now, date) : toughAsk(entry, now, date));
      if (!made) return dropWaiting(id);
      const note = entry.note!;
      if (asking.current.get(id) === note) return;
      const dangerOnly = waitingReplies()[id]?.dangerOnly;
      asking.current.set(id, note);
      setFlying((ids) => [...new Set([...ids, id])]);
      const still = () => {
        const { checks, since } = material();
        const saved = checks.find((c) => c.id === id);
        if (!saved || saved.note !== note || !maySend(saved, since)) return false;
        lately.current.set(id, Date.now());
        tried(id);
        return true;
      };
      try {
        const answer = await ask(made.ask, still);
        if (!answer) return;
        const landed = await attach(id, { note, answer, dangerOnly });
        // Unless he changed the words meanwhile, and those are being asked about now.
        if (asking.current.get(id) === note) dropWaiting(id);
        if (landed && "danger" in answer) danger();
      } finally {
        if (asking.current.get(id) === note) {
          asking.current.delete(id);
          setFlying((ids) => ids.filter((i) => i !== id));
        }
      }
    },
    [ask, attach, danger, material, timeZone],
  );

  const again = useEffectEvent(() => {
    if (document.visibilityState !== "visible" || !navigator.onLine) return;
    for (const id of Object.keys(waitingReplies())) {
      if (Date.now() - (lately.current.get(id) ?? 0) >= GAP_MS) void run(id);
    }
  });
  useEffect(() => {
    if (status !== "ready" || !on) return;
    const look = () => again();
    look();
    window.addEventListener("focus", look);
    window.addEventListener("online", look);
    document.addEventListener("visibilitychange", look);
    return () => {
      window.removeEventListener("focus", look);
      window.removeEventListener("online", look);
      document.removeEventListener("visibilitychange", look);
    };
    // Also once a sync gets through after all: before that, nothing is sent.
  }, [status, on, sync]);

  // Help opens as soon as he is here and not in the middle of writing, also after the app was closed.
  const offer = useEffectEvent(() => {
    if (document.visibilityState !== "visible" || document.querySelector("dialog[open] textarea")) return;
    oweHelp(false);
    setOwed(false);
    help.show();
  });
  useEffect(() => {
    if (status !== "ready" || !owed) return;
    const first = setTimeout(offer);
    const timer = setInterval(offer, 300);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [status, owed]);

  const value = useMemo(
    (): Replies => ({
      start(entry, { dangerOnly } = {}) {
        if (!on || !maySend(entry, material().since)) return false;
        addWaiting(entry.id, { dangerOnly });
        if (!navigator.onLine) return false;
        void run(entry.id);
        return true;
      },
      waiting: (id) => flying.includes(id),
      danger,
    }),
    [on, flying, material, run, danger],
  );
  return <RepliesContext value={value}>{children}</RepliesContext>;
}

export function useReplies(): Replies {
  const replies = useContext(RepliesContext);
  if (!replies) throw new Error("useReplies needs RepliesProvider");
  return replies;
}
