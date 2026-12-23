"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { LongText } from "@/components/ui/long-text";
import type { As, Saved } from "@/features/write/use-coach";
import { aside, Feel, Help, Write } from "@/features/write/views";
import type { Side } from "@/lib/coach/playbook";
import { daySummary } from "@/lib/coach/tally";
import { usePutDay, useRecords, useStore } from "@/lib/data-provider";
import { addDays, type LocalDate } from "@/lib/day";
import { useCard } from "./use-card";

type Step = { at: "day" } | { at: "feel"; side: Side } | { at: "good" } | { at: "tomorrow" } | { at: "help" };

const TITLES: Record<Step["at"], string> = {
  day: "How was today?",
  feel: "How was today?",
  good: "One good thing",
  tomorrow: "Tomorrow",
  help: "You don't have to handle this alone.",
};

/** The day, one good thing, and tomorrow. Each can be skipped. `date` is the day being closed. */
export function EveningDialog({ open, date, onClose }: { open: boolean; date: LocalDate; onClose(): void }) {
  const [step, setStep] = useState<Step>({ at: "day" });
  const checks = useRecords("mood_checks").filter((c) => c.local_date === date);
  const { put } = useStore();
  const putDay = usePutDay();
  const { card, save } = useCard(addDays(date, 1));
  const as: As = { source: "evening", local_date: date };

  const close = () => {
    onClose();
    setStep({ at: "day" });
  };
  const next = ({ what }: Pick<Saved, "what">) => setStep(what === "help" ? { at: "help" } : { at: "good" });
  const skip = (to: Step) => (
    <button type="button" onClick={() => setStep(to)} className={`mt-4 ${aside}`}>
      Skip
    </button>
  );

  return (
    <Dialog page open={open} onClose={close} title={TITLES[step.at]}>
      {step.at === "day" && (
        <>
          <p className="mb-6 text-muted">{daySummary(checks)}</p>
          <Write
            draftKey="evening"
            label="Anything left to say about it?"
            as={as}
            onSaved={next}
            onFeel={(side) => setStep({ at: "feel", side })}
          />
          {skip({ at: "good" })}
        </>
      )}
      {step.at === "feel" && (
        <Feel side={step.side} as={as} onPicked={() => setStep({ at: "good" })} onWrite={() => setStep({ at: "day" })} />
      )}
      {step.at === "good" && (
        <>
          <LongText
            draftKey="good"
            label="What went well, or what are you grateful for?"
            onSubmit={async (note) => {
              await put("good_things", { note, local_date: date });
              setStep({ at: "tomorrow" });
            }}
          />
          {skip({ at: "tomorrow" })}
        </>
      )}
      {step.at === "tomorrow" && (
        <>
          <p className="text-muted">Remember</p>
          <p className="mb-6 break-words text-lg font-semibold">{card.remember}</p>
          <LongText
            draftKey="focus"
            initialText={card.focus}
            label="Your 1 focus"
            max={300}
            buttons={({ submit, empty, tooLong }) => (
              <Button
                disabled={empty || tooLong}
                onClick={() =>
                  submit(async (focus) => {
                    await save({ focus });
                    await putDay("evenings", date, { is_private: false });
                    close();
                  })
                }
              >
                Close the day
              </Button>
            )}
          />
        </>
      )}
      {step.at === "help" && <Help onClose={close} />}
    </Dialog>
  );
}
