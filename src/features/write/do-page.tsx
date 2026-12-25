"use client";

import { useState } from "react";
import { Breath } from "@/components/ui/breath";
import { Button } from "@/components/ui/button";
import { ACTIVITIES, dayOf, isWritten, lineOf, type Todo } from "@/lib/coach/activities";
import { useSettings, useStore } from "@/lib/data-provider";
import { localDate } from "@/lib/day";
import { type Saved } from "./use-coach";
import { aside, Write } from "./views";

/** One activity. Whether it got lighter decides which one comes first next time. */
export function DoPage({
  todo,
  entry,
  onSaved,
  onClose,
}: {
  todo: Todo;
  /** The hard entry it is for. */
  entry: string | null;
  /** What he wrote is an entry, and goes on like any other. */
  onSaved(saved: Saved): void;
  onClose(): void;
}) {
  const { all, put } = useStore();
  const { timeZone } = useSettings();
  const [begun] = useState(() => localDate(new Date(), timeZone));
  const [breathing, setBreathing] = useState(todo.activity === "breathe");
  const { activity } = todo;
  const { minutes, steps } = ACTIVITIES[activity];
  const did = (lighter: boolean) =>
    put("activities", {
      activity,
      lighter,
      local_date: dayOf(begun, new Date(), timeZone),
      mood_check_id: all("mood_checks").some((c) => c.id === entry) ? entry : null,
    });
  const answer = async (lighter: boolean) => {
    await did(lighter);
    onClose();
  };

  if (isWritten(activity))
    return (
      <Write
        draftKey={`todo:${activity}`}
        label={lineOf(todo)}
        hint={`${steps[0]} On paper is fine too.`}
        ask="How does it feel now?"
        as={() => ({ source: "activity", local_date: dayOf(begun, new Date(), timeZone) })}
        onFeel={(side) => answer(side === "good")}
        onSaved={async (saved) => {
          if (!saved.record.is_private) await did(saved.record.side === "good");
          onSaved(saved);
        }}
      />
    );
  return (
    <>
      <p className="break-words text-lg">{lineOf(todo)}</p>
      <ul className="mt-4 flex flex-col gap-2 text-muted">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ul>
      {breathing && <Breath seconds={minutes * 60} onOver={() => setBreathing(false)} />}
      <p className="mt-8 mb-3 font-semibold">When it&apos;s done, how is it?</p>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="quiet" onClick={() => answer(true)}>
          Lighter
        </Button>
        <Button variant="quiet" onClick={() => answer(false)}>
          Same
        </Button>
      </div>
      <button type="button" onClick={onClose} className={`mt-4 ${aside}`}>
        Later
      </button>
    </>
  );
}
