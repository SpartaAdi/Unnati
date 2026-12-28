"use client";

import { useRef, useState } from "react";
import { Bar } from "@/components/ui/bar";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { aside } from "@/features/write/views";
import { HOW_MUCH, openRound, STATEMENTS, traitsDue } from "@/lib/coach/traits";
import { usePutDay, useRecords, useSettings, useStore } from "@/lib/data-provider";
import { localDate } from "@/lib/day";

const LATER = "unnati:statements-later";
/** He said "Later" today, on this device. Then the way to his plan does not ask once more. */
export const laterToday = (today: string): boolean => {
  try {
    return localStorage.getItem(LATER) === today;
  } catch {
    return false;
  }
};
/** A second tap this soon is the same one. It would answer the next statement unseen. */
const ONE_TAP_MS = 300;

export const HOW_I_SEE_MYSELF = "How do you see yourself?";

/** Twenty statements, one tap each. Every tap is saved, so he can stop anywhere and go on on any device. */
export function Statements({ onDone }: { onDone(): void }) {
  const { timeZone } = useSettings();
  const rows = useRecords("traits");
  const { all, put } = useStore();
  const putDay = usePutDay();
  const [today] = useState(() => localDate(new Date(), timeZone));
  /** Going back to one he has answered. */
  const [again, setAgain] = useState<number | null>(null);
  const last = useRef(0);
  const row = openRound(rows, today);
  const answers = row?.answers ?? STATEMENTS.map(() => null);
  const at = again ?? answers.findIndex((a) => a === null);
  // Finished on his other device.
  if (!row && !traitsDue(rows, today)) return <Button onClick={onDone}>Go on</Button>;

  async function answer(value: number) {
    if (Date.now() - last.current < ONE_TAP_MS) return;
    last.current = Date.now();
    const now = openRound(all("traits"), today);
    const next = (now?.answers ?? STATEMENTS.map(() => null)).with(at, value);
    setAgain(null);
    await (now ? put("traits", { id: now.id, answers: next }) : putDay("traits", today, { answers: next }));
    if (!next.includes(null)) onDone();
  }
  return (
    <>
      <p className="text-muted">How much is this you, as you are and not as you would like to be? It is your own view, and nobody compares it.</p>
      <Bar share={at / STATEMENTS.length} className="mt-5" />
      <p className="mt-2 text-[15px] text-muted tabular-nums">{`${at + 1} of ${STATEMENTS.length}`}</p>
      <p id="statement" aria-live="polite" className="mt-3 min-h-[2lh] text-2xl font-semibold leading-tight">
        {STATEMENTS[at].text}
      </p>
      <div role="group" aria-labelledby="statement" className="mt-5 flex flex-col gap-2">
        {HOW_MUCH.map((text, i) => (
          <button
            key={text}
            type="button"
            aria-pressed={again === null ? undefined : answers[at] === i + 1}
            onClick={() => answer(i + 1)}
            className="min-h-12 rounded-[20px] bg-soft px-5 text-left font-semibold transition-transform active:scale-[0.99] aria-pressed:bg-action aria-pressed:text-on-action"
          >
            {text}
          </button>
        ))}
      </div>
      <div className="mt-4 flex gap-x-8">
        {at > 0 && (
          <button type="button" onClick={() => setAgain(at - 1)} className={aside}>
            Back
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            try {
              localStorage.setItem(LATER, today);
            } catch {
              // No storage: he may be asked once more today.
            }
            onDone();
          }}
          className={aside}
        >
          Later
        </button>
      </div>
    </>
  );
}

export const StatementsDialog = ({ onClose }: { onClose(): void }) => (
  <Dialog page open onClose={onClose} title={HOW_I_SEE_MYSELF}>
    <Statements onDone={onClose} />
  </Dialog>
);
