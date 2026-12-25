"use client";

import { useEffect, useState } from "react";
import { Breath } from "@/components/ui/breath";
import { Button } from "@/components/ui/button";
import { ACTIVITIES, dayOf, isWritten, lineOf, type Todo } from "@/lib/coach/activities";
import { staysHere } from "@/lib/coach/digest";
import { useSettings, useStore } from "@/lib/data-provider";
import { eveningDate, localDate } from "@/lib/day";
import { useOnce } from "@/lib/use-once";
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
  // Its own for each entry, or for the day: half a text about one thing never turns up under another.
  const [draftKey] = useState(() => `todo:${entry ?? eveningDate(new Date(), timeZone)}:${todo.activity}`);
  const [breathing, setBreathing] = useState(todo.activity === "breathe");
  const { activity } = todo;
  const { minutes, steps } = ACTIVITIES[activity];
  const about = all("mood_checks").find((c) => c.id === entry);
  const did = (lighter: boolean, id = about?.id ?? null) =>
    put("activities", { activity, lighter, local_date: dayOf(begun, new Date(), timeZone), mood_check_id: id });
  const answer = useOnce(async (lighter: boolean) => {
    await did(lighter);
    onClose();
  });
  useEffect(() => {
    // From another page of this dialog. When the dialog itself opens, it does this.
    document.querySelector<HTMLTextAreaElement>("dialog[open] textarea")?.focus();
  }, []);

  if (isWritten(activity))
    return (
      <Write
        draftKey={draftKey}
        keep={!!about && staysHere(about)}
        label={lineOf(todo)}
        hint={`${steps[0]} On paper is fine too.`}
        ask="How does it feel now?"
        as={() => ({ source: "activity", local_date: dayOf(begun, new Date(), timeZone) })}
        onFeel={(side) => answer(side === "good")}
        onSaved={async (saved) => {
          const { id, record } = saved;
          // Kept here, it goes by the row too that he did it. His words are safe by now, so a failure here stops nothing.
          if (!record.is_private) await did(record.side === "good", staysHere(record) ? id : undefined).catch(() => {});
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
