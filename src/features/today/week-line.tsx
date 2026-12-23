"use client";

import { useEffect, useState } from "react";
import { useTab } from "@/components/shell/tab-context";
import { useWeek } from "@/features/growth/use-week";
import type { LocalDate } from "@/lib/day";

const KEY = "unnati:week-seen";
const load = (): LocalDate | null => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

/** The way to the weekly review, until he has been in Growth. Kept on this device. */
export function WeekLine() {
  const sunday = useWeek();
  const { tab, go } = useTab();
  const [seen, setSeen] = useState(load);
  if (sunday && tab === "growth" && seen !== sunday) setSeen(sunday);
  useEffect(() => {
    if (!seen) return;
    try {
      localStorage.setItem(KEY, seen);
    } catch {
      // No storage: the line is back after a reload.
    }
  }, [seen]);
  if (!sunday || seen === sunday) return null;
  return (
    <button
      type="button"
      onClick={() => go("growth")}
      className="min-h-11 self-start text-left font-semibold underline decoration-soft decoration-2 underline-offset-4"
    >
      Your week is ready
    </button>
  );
}
