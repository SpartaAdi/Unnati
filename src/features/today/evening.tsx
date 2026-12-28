"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { LongText } from "@/components/ui/long-text";
import { useAi } from "@/features/coach/coach-provider";
import { useReplies } from "@/features/coach/replies";
import { useAskCard } from "@/features/coach/use-ask-card";
import type { As } from "@/features/write/use-coach";
import { Paused } from "@/features/help/help-provider";
import { aside, Feel, Write } from "@/features/write/views";
import type { EveningAnswer } from "@/lib/coach/asks";
import type { Side } from "@/lib/coach/playbook";
import { coachingPaused } from "@/lib/coach/safety";
import { daySummary } from "@/lib/coach/tally";
import { usePutDay, useRecords, useSettings, useStore } from "@/lib/data-provider";
import { addDays, type LocalDate } from "@/lib/day";
import { useHelp } from "@/lib/help-context";
import { useNow } from "@/lib/use-now";
import { TaskSaid } from "./task-said";
import { useCard } from "./use-card";
import { useTask } from "./use-task";

type Step =
  | { at: "day" }
  | { at: "feel"; side: Side }
  | { at: "good" }
  /** The AI's idea for tomorrow, if it was here in time. Nothing moves on the page if it comes later. */
  | { at: "tomorrow"; offered: string; remember: string | null };

interface Asked {
  answer: EveningAnswer | null;
}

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
  const summary = daySummary(all.filter((c) => c.local_date === date));
  const { timeZone } = useSettings();
  const help = useHelp();
  const { on } = useAi();
  const replies = useReplies();
  const now = useNow();
  const paused = !!now && coachingPaused(now, timeZone, all);
  const { put } = useStore();
  const putDay = usePutDay();
  const askCard = useAskCard();
  const next = addDays(date, 1);
  const { ownRemember, saved, task: tomorrows, save } = useCard(next);
  // Up here and not in the first step, so that it is saved also when he moves on quickly.
  const { task, said, say } = useTask(date);
  const as: As = { source: "evening", local_date: date };

  const [was, setWas] = useState(false);
  /** Decided when it opens. Nothing appears or goes while he is in it. */
  const [asksTask, setAsksTask] = useState(false);
  if (open !== was) {
    setWas(open);
    if (open && now) setAsksTask(!paused && said === null);
  }

  /** Asked once the day is written down, so that the answer is there by the last step. */
  const asked = useRef<Asked | null>(null);

  function ask() {
    if (asked.current || !on) return;
    const request: Asked = { answer: null };
    asked.current = request;
    void askCard(next)
      .then((answer) => (request.answer = answer))
      .catch(() => {});
  }

  const finish = () => {
    onClose();
    setStep({ at: "day" });
    asked.current = null;
  };
  const toGood = () => {
    ask();
    setStep({ at: "good" });
  };
  const toTomorrow = () => {
    const answer = asked.current?.answer;
    // His own words from before come first.
    setStep({ at: "tomorrow", offered: saved?.focus?.trim() || answer?.focus || tomorrows.full, remember: answer?.remember ?? null });
  };

  async function closeDay(focus: string, offered: string) {
    // What he leaves as it is stays whose it is, and then a better idea can still come overnight.
    if (focus !== offered) await save({ focus });
    await putDay("evenings", date, { is_private: false });
    finish();
  }

  return (
    <Dialog page open={open} onClose={finish} title={TITLES[step.at]}>
      {step.at === "day" && (
        <>
          {summary && <p className="mb-6 text-muted">{summary}</p>}
          {asksTask && (
            <TaskSaid task={task} said={said} say={say} />
          )}
          <Write
            draftKey="evening"
            label="Anything left to say about it?"
            as={as}
            onSaved={({ what, record }) => {
              // The evening goes on. The reply is under the entry when it comes.
              replies.start(record);
              if (what === "help") help.show();
              else toGood();
            }}
            onFeel={(side) => setStep({ at: "feel", side })}
          />
          <Skip onSkip={toGood} />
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
          <p className="mb-6 break-words text-lg font-semibold">{step.remember ?? ownRemember}</p>
          <LongText
            draftKey="focus"
            initialText={step.offered}
            label="One thing to do"
            hint="Keep it, or make it yours."
            max={300}
            buttons={({ submit, empty, tooLong }) => (
              <Button
                disabled={empty || tooLong}
                onClick={() => submit((text) => closeDay(text, step.offered))}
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
