"use client";

import { useState } from "react";
import { Breath } from "@/components/ui/breath";
import { Button } from "@/components/ui/button";
import { Picks } from "@/components/ui/chips";
import { Dialog } from "@/components/ui/dialog";
import { Line } from "@/components/ui/line";
import { BeforeISay } from "@/features/write/how-it-sounds";
import { Fear, Proof } from "@/features/write/proof";
import { useWrite } from "@/features/write/write-provider";
import { questionFor } from "@/lib/coach/questions";
import { useSettings, useStore } from "@/lib/data-provider";
import { type LocalDate, localDate } from "@/lib/day";
import { useCard } from "./use-card";

const MEETING = 30;
const MINUTES = [
  ["5", "5 minutes"],
  ["10", "10 minutes"],
  ["15", "15 minutes"],
] as const;
/** Before a meeting, before he says or sends something, or a few quiet minutes. On a day with a private entry (`bare`) there is only the breath. */
export function TakeAMoment({ date, bare }: { date: LocalDate; bare: boolean }) {
  const [open, setOpen] = useState(false);
  const [asked, setSaying] = useState(false);
  const saying = asked && !bare;
  const close = () => {
    setOpen(false);
    setSaying(false);
  };
  return (
    <>
      <Button variant="quiet" className="self-start" onClick={() => setOpen(true)}>
        Take a moment
      </Button>
      <Dialog page open={open} onClose={close} title={saying ? "Before I say or send it" : "Take a moment"}>
        {saying ? <BeforeISay onDone={close} /> : <Moment date={date} bare={bare} onSay={() => setSaying(true)} onDone={close} />}
      </Dialog>
    </>
  );
}

function Moment({ date, bare, onSay, onDone }: { date: LocalDate; bare: boolean; onSay(): void; onDone(): void }) {
  const { card } = useCard(date);
  const { open: openBox } = useWrite();
  const { put } = useStore();
  const { timeZone } = useSettings();
  const [seconds, setSeconds] = useState<number | null>(null);
  const [over, setOver] = useState(false);
  const meeting = seconds === MEETING;

  if (seconds === null)
    return (
      <>
        <Button className="w-full" onClick={() => setSeconds(MEETING)}>
          30 seconds before a meeting
        </Button>
        {!bare && (
          <Button variant="quiet" className="mt-3 w-full" onClick={onSay}>
            Before I say or send it
          </Button>
        )}
        <p className="mt-8 mb-3 font-semibold">Or sit quietly</p>
        <Picks label="Sit quietly" options={MINUTES} onPick={(minutes) => setSeconds(Number(minutes) * 60)} />
      </>
    );
  if (over && meeting && !bare)
    return (
      <>
        <p role="status" className="mb-6 text-lg">
          Ready.
        </p>
        <Proof />
        <Fear
          draftKey={`meeting:${date}`}
          hint="You can skip this. I'll ask how it went."
          onDone={async (feared) => {
            if (feared) await put("situations", { feared, due_on: localDate(new Date(), timeZone), status: "open", is_private: false });
            onDone();
          }}
        />
      </>
    );
  if (over)
    return (
      <>
        <p role="status" className="text-lg">
          {meeting ? "Ready." : "Time's up."}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={onDone}>Done</Button>
          {!meeting && (
            <Button
              variant="quiet"
              onClick={() => {
                onDone();
                openBox({ kind: "write" });
              }}
            >
              Write it down
            </Button>
          )}
        </div>
      </>
    );
  return (
    <>
      {!meeting && !bare && <p className="text-lg">{questionFor(date)}</p>}
      <Breath
        seconds={seconds}
        onOver={() => setOver(true)}
      />
      {meeting && !bare && (
        <dl className="flex flex-col gap-3 text-[17px] leading-snug">
          <Line name="Aim for">
            <strong className="font-semibold">{card.feel}</strong>
          </Line>
          <Line name="Remember">{card.remember}</Line>
        </dl>
      )}
    </>
  );
}
