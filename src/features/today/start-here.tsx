"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Setup } from "@/features/growth/setup";
import { aside } from "@/features/write/views";
import { useRecords, useSession } from "@/lib/data-provider";
import type { LocalDate } from "@/lib/day";

const KEY = "unnati:not-now";
/** After this many times it stays only in Growth. */
const MOST = 3;

interface NotNow {
  day: LocalDate | null;
  times: number;
}
const load = (): NotNow => {
  try {
    return { day: null, times: 0, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return { day: null, times: 0 };
  }
};

/** The way in, until he has a plan. "Not now" is counted on this device. */
export function StartHere({ today }: { today: LocalDate }) {
  const sprints = useRecords("sprints");
  const checks = useRecords("mood_checks");
  const { sync } = useSession();
  const [notNow, setNotNow] = useState(load);
  const [open, setOpen] = useState(false);
  // On a new device his plan may still be on its way.
  const unknown = sync === "waiting" && !checks.length;
  if (sprints.length || unknown || notNow.times >= MOST || notNow.day === today) return null;

  function later() {
    const next = { day: today, times: notNow.times + 1 };
    setNotNow(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // No storage: it is back after a reload.
    }
  }
  return (
    <section aria-labelledby="start-here" className="rounded-[28px] border border-ink/10 p-6">
      <h2 id="start-here" className="text-2xl font-semibold leading-tight">
        Start here
      </h2>
      <p className="mt-2 text-muted">Two minutes. Then I know what to help you with.</p>
      <div className="mt-5 flex items-center gap-6">
        <Button onClick={() => setOpen(true)}>Start</Button>
        <button type="button" onClick={later} className={aside}>
          Not now
        </button>
      </div>
      {open && <Setup today={today} onDone={() => setOpen(false)} />}
    </section>
  );
}
