"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { LongText } from "@/components/ui/long-text";
import { useGemini } from "@/features/coach/coach-provider";
import { useReplies } from "@/features/coach/replies";
import type { As } from "@/features/write/use-coach";
import { Paused } from "@/features/help/help-provider";
import { aside, Feel, Write } from "@/features/write/views";
import { askForNote } from "@/lib/coach/ask";
import { digest, type Note } from "@/lib/coach/digest";
import type { Side } from "@/lib/coach/playbook";
import { coachingPaused } from "@/lib/coach/safety";
import { daySummary } from "@/lib/coach/tally";
import { usePutDay, useRecords, useSettings, useStore } from "@/lib/data-provider";
import { addDays, type LocalDate } from "@/lib/day";
import { useHelp } from "@/lib/help-context";
import type { RecordOf } from "@/lib/records";
import { useNow } from "@/lib/use-now";
import { useCard } from "./use-card";

type Check = RecordOf<"mood_checks">;

type Step =
  | { at: "day" }
  | { at: "feel"; side: Side }
  | { at: "good" }
  /** Gemini's focus, if it was here in time. Nothing moves on the page if it comes later. */
  | { at: "tomorrow"; idea: string | null };

const TITLES: Record<Step["at"], string> = {
  day: "How was today?",
  feel: "How was today?",
  good: "One good thing",
  tomorrow: "Tomorrow",
};

function Skip({ onSkip }: { onSkip(): void }) {
  return (
    <button type="button" onClick={onSkip} className={`mt-4 ${aside}`}>
      Skip
    </button>
  );
}

/** The day, one good thing, and tomorrow. Each can be skipped. `date` is the day being closed. */
export function EveningDialog({ open, date, onClose }: { open: boolean; date: LocalDate; onClose(): void }) {
  const [step, setStep] = useState<Step>({ at: "day" });
  const all = useRecords("mood_checks");
  const checks = all.filter((c) => c.local_date === date);
  const situations = useRecords("situations");
  const sprint = useRecords("sprints").findLast((s) => s.status === "active") ?? null;
  const { timeZone } = useSettings();
  const help = useHelp();
  const gemini = useGemini();
  const replies = useReplies();
  const now = useNow();
  const paused = !!now && coachingPaused(now, timeZone, all);
  const { put } = useStore();
  const putDay = usePutDay();
  const { card, save } = useCard(addDays(date, 1));
  const as: As = { source: "evening", local_date: date };

  /** Asked once the day is written down, so that the answer is there by the last step. */
  const asked = useRef<{ answer: Promise<Note | null>; note: Note | null } | null>(null);

  function ask(records: Check[]) {
    if (asked.current || !gemini.on || !records.length || coachingPaused(new Date(), timeZone, records)) return;
    const request = { answer: askForNote(digest({ checks: records, situations, sprint, date })), note: null as Note | null };
    void request.answer.then((note) => (request.note = note));
    asked.current = request;
  }

  const finish = () => {
    onClose();
    setStep({ at: "day" });
    asked.current = null;
  };
  const toGood = (saved?: Check) => {
    ask(saved ? [...all.filter((c) => c.id !== saved.id), saved] : all);
    setStep({ at: "good" });
  };
  const toTomorrow = () => setStep({ at: "tomorrow", idea: asked.current?.note?.focus ?? null });

  async function closeDay(focus: string) {
    await save({ focus });
    await putDay("evenings", date, { is_private: false });
    // The note may still be on its way. It lands on the card by itself, and never touches his focus.
    void asked.current?.answer
      .then((note) => note && putDay("daily_cards", addDays(date, 1), { do_line: note.note }))
      .catch(() => {});
    finish();
  }

  return (
    <Dialog page open={open} onClose={finish} title={TITLES[step.at]}>
      {step.at === "day" && (
        <>
          <p className="mb-6 text-muted">{daySummary(checks)}</p>
          <Write
            draftKey="evening"
            label="Anything left to say about it?"
            as={as}
            onSaved={({ what, record }) => {
              // The evening goes on. The reply is under the entry when it comes.
              replies.start(record);
              if (what === "help") help.show();
              else toGood(record);
            }}
            onFeel={(side) => setStep({ at: "feel", side })}
          />
          <Skip onSkip={() => toGood()} />
        </>
      )}
      {step.at === "feel" && (
        <Feel side={step.side} as={as} onPicked={toGood} onWrite={() => setStep({ at: "day" })} />
      )}
      {step.at === "good" && (
        <>
          <LongText
            draftKey="good"
            label="What went well, or what are you grateful for?"
            onSubmit={async (note) => {
              await put("good_things", { note, local_date: date });
              toTomorrow();
            }}
          />
          <Skip onSkip={toTomorrow} />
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
            suggestions={step.idea ? [step.idea] : []}
            buttons={({ submit, empty, tooLong }) => (
              <Button
                disabled={empty || tooLong}
                onClick={() => submit(closeDay)}
              >
                Close the day
              </Button>
            )}
          />
        </>
      )}
      {paused && (
        <div className="mt-8 border-t border-soft pt-6">
          <Paused />
        </div>
      )}
    </Dialog>
  );
}
