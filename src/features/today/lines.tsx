"use client";

import { useEffect, useState } from "react";
import { useTab } from "@/components/shell/tab-context";
import { useLevels } from "@/features/growth/use-levels";
import { ABILITIES, type Ability } from "@/lib/coach/abilities";
import { useSession, useSettings } from "@/lib/data-provider";
import type { LocalDate } from "@/lib/day";
import { daysHere } from "@/lib/progress";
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

/** Once for each new level of an ability. A new device starts from the levels he has, so it has nothing to announce. */
export function LevelLine() {
  const { tab } = useTab();
  const { sync } = useSession();
  const levels = useLevels();
  const [seen, setSeen] = useSeen("unnati:levels-seen");
  const now = JSON.stringify(Object.fromEntries(levels.map((a) => [a.ability, a.level])));
  const before = seen === null ? null : (JSON.parse(seen) as Partial<Record<Ability, number>>);
  const up = before && levels.find((a) => a.level > (before[a.ability] ?? a.level));
  // One he has just chosen, or set himself, is no news.
  if (seen !== now && sync === "synced" && (!up || tab === "growth")) setSeen(now);
  return up ? <Way to="growth">{`${ABILITIES[up.ability].name}: level ${up.level}`}</Way> : null;
}

const AWAY_DAYS = 3;
/** After some days away. It asks for nothing, and goes with the first thing he writes. */
export function WelcomeBack({ today }: { today: LocalDate }) {
  const { timeZone } = useSettings();
  const last = daysHere(useEverything(), timeZone).at(-1);
  if (!last || (Date.parse(today) - Date.parse(last)) / 86_400_000 < AWAY_DAYS) return null;
  return <p className="text-lg font-semibold">Welcome back. Nothing to catch up on.</p>;
}
