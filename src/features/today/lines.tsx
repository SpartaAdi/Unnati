"use client";

import { useEffect, useState } from "react";
import { useTab } from "@/components/shell/tab-context";
import { useWeek } from "@/features/growth/use-week";
import { useSession, useSettings } from "@/lib/data-provider";
import type { LocalDate } from "@/lib/day";
import { daysHere, level, points } from "@/lib/progress";
import type { Tab } from "@/lib/tabs";
import { useEverything } from "@/lib/use-everything";

const load = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

/** What he has seen already, kept on this device. */
function useSeen(key: string): [string | null, (value: string) => void] {
  const [seen, setSeen] = useState(() => load(key));
  useEffect(() => {
    if (!seen) return;
    try {
      localStorage.setItem(key, seen);
    } catch {
      // No storage: the line is back after a reload.
    }
  }, [key, seen]);
  return [seen, setSeen];
}

function Way({ to, children }: { to: Tab; children: string }) {
  const { go } = useTab();
  return (
    <button
      type="button"
      onClick={() => go(to)}
      className="min-h-11 self-start text-left font-semibold underline decoration-soft decoration-2 underline-offset-4"
    >
      {children}
    </button>
  );
}

/** The way to the weekly review, until he has been in Growth. */
export function WeekLine() {
  const sunday = useWeek();
  const { tab } = useTab();
  const [seen, setSeen] = useSeen("unnati:week-seen");
  if (sunday && tab === "growth" && seen !== sunday) setSeen(sunday);
  return sunday && seen !== sunday ? <Way to="growth">Your week is ready</Way> : null;
}

/** Once for each new level. A new device starts from the level he has, so it has nothing to announce. */
export function LevelLine() {
  const { tab } = useTab();
  const { sync } = useSession();
  const [seen, setSeen] = useSeen("unnati:level-seen");
  const { n, name } = level(points(useEverything()));
  if ((seen === null && sync === "synced") || (seen !== null && tab === "me" && n > Number(seen))) setSeen(String(n));
  return seen !== null && n > Number(seen) ? <Way to="me">{`Level ${n}: ${name}`}</Way> : null;
}

const AWAY_DAYS = 3;
/** After some days away. It asks for nothing, and goes with the first thing he writes. */
export function WelcomeBack({ today }: { today: LocalDate }) {
  const { timeZone } = useSettings();
  const last = daysHere(useEverything(), timeZone).at(-1);
  if (!last || (Date.parse(today) - Date.parse(last)) / 86_400_000 < AWAY_DAYS) return null;
  return <p className="text-lg font-semibold">Welcome back. Nothing to catch up on.</p>;
}
