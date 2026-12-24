"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { LongText } from "@/components/ui/long-text";
import { Allow, ALLOW_TITLE } from "@/features/coach/allow";
import { useGemini } from "@/features/coach/coach-provider";
import { useReplies } from "@/features/coach/replies";
import { useAskCard } from "@/features/coach/use-ask-card";
import type { As } from "@/features/write/use-coach";
import { Paused } from "@/features/help/help-provider";
import { aside, Feel, Write } from "@/features/write/views";
import type { EveningAnswer } from "@/lib/coach/asks";
import type { Side } from "@/lib/coach/playbook";
import { PRACTICES } from "@/lib/coach/practices";
import { coachingPaused, justTough } from "@/lib/coach/safety";
import { daySummary } from "@/lib/coach/tally";
import { usePutDay, useRecords, useSession, useSettings, useStore } from "@/lib/data-provider";
import { addDays, type LocalDate } from "@/lib/day";
import { useHelp } from "@/lib/help-context";
import { useNow } from "@/lib/use-now";
import { PRESS } from "./for-today";
import { useCard, useDidIt } from "./use-card";

type Step =
  /** Only until he has answered it once. */
  | { at: "allow" }
  | { at: "day" }
  | { at: "feel"; side: Side }
  | { at: "good" }
  /** Gemini's focus, if it was here in time. Nothing moves on the page if it comes later. */
  | { at: "tomorrow"; idea: string | null; remember: string | null };

interface Asked {
  answer: EveningAnswer | null;
}

const TITLES: Record<Step["at"], string> = {
  allow: ALLOW_TITLE,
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
  const { sync } = useSession();
  const { timeZone } = useSettings();
  const help = useHelp();
  const gemini = useGemini();
  const replies = useReplies();
  const now = useNow();
  const paused = !!now && coachingPaused(now, timeZone, all);
  const { put } = useStore();
  const putDay = usePutDay();
  const askCard = useAskCard();
  const next = addDays(date, 1);
  const { ownRemember, ownFocus, practice, save } = useCard(next);
  const today = useCard(date);
  // Up here and not in the first step, so that it is saved also when he moves on quickly.
  const [done, sayDone] = useDidIt(date);
  const as: As = { source: "evening", local_date: date };

  const [was, setWas] = useState(false);
  /** Decided when it opens. Nothing appears or goes while he is in it. */
  const [asksPractice, setAsksPractice] = useState(false);
  if (open !== was) {
    setWas(open);
    if (open && now) {
      setAsksPractice(!paused && done === null);
      // Only when this device has heard from the others: he can have answered it there.
      if (gemini.state === "not_asked" && sync === "synced" && !paused && !justTough(now, all)) setStep({ at: "allow" });
    }
  }

  /** Asked once the day is written down, so that the answer is there by the last step. */
  const asked = useRef<Asked | null>(null);

  function ask() {
    if (asked.current || !gemini.on) return;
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
    setStep({ at: "tomorrow", idea: answer?.focus ?? null, remember: answer?.remember ?? null });
  };

  async function closeDay(focus: string) {
    // The practice too, because the reminders read it from the card.
    await save({ focus, practice });
    await putDay("evenings", date, { is_private: false });
    finish();
  }

  return (
    <Dialog page open={open} onClose={finish} title={TITLES[step.at]}>
      {step.at === "allow" && <Allow onAnswer={() => setStep({ at: "day" })} />}
      {step.at === "day" && (
        <>
          {summary && <p className="mb-6 text-muted">{summary}</p>}
          {asksPractice && (
            <div className="mb-8">
              <p className="font-semibold">{PRACTICES[today.practice]}</p>
              <div className="mt-3 flex flex-wrap gap-2.5">
                {([true, false] as const).map((answer) => (
                  <button
                    key={String(answer)}
                    type="button"
                    aria-pressed={done === answer}
                    onClick={() => sayDone(done === answer ? null : answer)}
                    className={PRESS}
                  >
                    {answer ? "Did it" : "Not today"}
                  </button>
                ))}
              </div>
            </div>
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
            initialText={ownFocus}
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
