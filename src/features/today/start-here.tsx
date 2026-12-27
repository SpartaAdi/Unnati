"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Setup } from "@/features/growth/setup";
import { useTalk } from "@/features/talk/talk-provider";
import { aside } from "@/features/write/views";
import { ABOUT, talkNow } from "@/lib/coach/talk";
import { useRecords, useSession } from "@/lib/data-provider";
import type { LocalDate } from "@/lib/day";

/** After this many times it stays only in Growth. */
const MOST = 3;

interface NotNow {
  day: LocalDate | null;
  times: number;
}
const load = (key: string): NotNow => {
  try {
    return { day: null, times: 0, ...JSON.parse(localStorage.getItem(key) ?? "{}") };
  } catch {
    return { day: null, times: 0 };
  }
};

/** The way in: first the talk, then his 30 days. */
export function StartHere({ today }: { today: LocalDate }) {
  const sprints = useRecords("sprints");
  const checks = useRecords("mood_checks");
  const { sync } = useSession();
  const talk = talkNow(useRecords("talk"), useRecords("app_settings")[0]);
  const { talk: goOn } = useTalk();
  const [open, setOpen] = useState(false);
  // On a new device his talk and his plan may still be on their way.
  if (sync === "waiting" && !checks.length && !talk.begun) return null;
  if (!talk.over) {
    const done = talk.open.length ? talk.open[0].n! - 1 : talk.asked;
    return (
      <Way
        key="talk"
        name="talk"
        today={today}
        title="Let me get to know you"
        text={done ? `${done} of about ${Math.max(ABOUT, talk.asked)} done.` : "About ten questions, made from what you have told me. Stop any time and go on later."}
        action={talk.begun ? "Go on" : "Start"}
        onStart={goOn}
      />
    );
  }
  if (sprints.length) return null;
  return (
    <>
      <Way
        key="plan"
        name="plan"
        today={today}
        title="Your next 30 days"
        text="Two minutes: how life is now, and one plan from all you told me."
        action="Start"
        onStart={() => setOpen(true)}
      />
      {open && <Setup today={today} onDone={() => setOpen(false)} />}
    </>
  );
}

/** "Not now" is counted on this device. */
function Way({ name, today, title, text, action, onStart }: { name: string; today: LocalDate; title: string; text: string; action: string; onStart(): void }) {
  const key = `unnati:not-now:${name}`;
  const [notNow, setNotNow] = useState(() => load(key));
  if (notNow.times >= MOST || notNow.day === today) return null;

  function later() {
    const next = { day: today, times: notNow.times + 1 };
    setNotNow(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // No storage: it is back after a reload.
    }
  }
  return (
    <section aria-labelledby="start-here" className="rounded-[28px] border border-ink/10 p-6">
      <h2 id="start-here" className="text-2xl font-semibold leading-tight">
        {title}
      </h2>
      <p className="mt-2 text-muted">{text}</p>
      <div className="mt-5 flex items-center gap-6">
        <Button onClick={onStart}>{action}</Button>
        <button type="button" onClick={later} className={aside}>
          Not now
        </button>
      </div>
    </section>
  );
}
