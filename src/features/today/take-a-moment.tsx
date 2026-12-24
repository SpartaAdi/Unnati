"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Picks } from "@/components/ui/chips";
import { Dialog } from "@/components/ui/dialog";
import { Line } from "@/components/ui/line";
import { Fear, Proof } from "@/features/write/proof";
import { useWrite } from "@/features/write/write-provider";
import { questionFor } from "@/lib/coach/questions";
import { useSettings, useStore } from "@/lib/data-provider";
import { type LocalDate, localDate } from "@/lib/day";
import { useCard, useDidIt } from "./use-card";

const MEETING = 30;
const MINUTES = [
  ["5", "5 minutes"],
  ["10", "10 minutes"],
  ["15", "15 minutes"],
] as const;
/** Seconds. Out is longer than in, because that is what calms. */
const IN = 4;
const OUT = 6;

/** Before a meeting, or a few quiet minutes. On a day with a private entry (`bare`) there is only the breath. */
export function TakeAMoment({ date, bare }: { date: LocalDate; bare: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="quiet" className="self-start" onClick={() => setOpen(true)}>
        Take a moment
      </Button>
      <Dialog page open={open} onClose={() => setOpen(false)} title="Take a moment">
        <Moment date={date} bare={bare} onDone={() => setOpen(false)} />
      </Dialog>
    </>
  );
}

function Moment({ date, bare, onDone }: { date: LocalDate; bare: boolean; onDone(): void }) {
  const { card, practice } = useCard(date);
  const [, sayDone] = useDidIt(date);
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
        onOver={() => {
          setOver(true);
          if (!meeting && practice === "quiet") sayDone(true);
        }}
      />
      {meeting && !bare && (
        <dl className="flex flex-col gap-3 text-[17px] leading-snug">
          <Line name="Focus">
            <strong className="font-semibold">{card.focus}</strong>
          </Line>
          <Line name="Remember">{card.remember}</Line>
        </dl>
      )}
    </>
  );
}

/** Goes by the clock, so it ends on time even if the phone was asleep in between. */
function Breath({ seconds, onOver }: { seconds: number; onOver(): void }) {
  /** Null at the very start, when the circle is still small and has not begun to grow. */
  const [passed, setPassed] = useState<number | null>(null);
  const end = useEffectEvent(onOver);
  useEffect(() => {
    const start = Date.now();
    const look = () => {
      const now = Math.floor((Date.now() - start) / 1000);
      setPassed(now);
      if (now >= seconds) end();
    };
    const first = requestAnimationFrame(look);
    const timer = setInterval(look, 250);
    document.addEventListener("visibilitychange", look);
    return () => {
      cancelAnimationFrame(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [seconds]);
  useAwake();

  const left = Math.max(0, seconds - (passed ?? 0));
  const breathingIn = (passed ?? 0) % (IN + OUT) < IN;
  return (
    <div className="my-8 flex flex-col items-center gap-5">
      <div className="flex size-56 items-center justify-center">
        <div
          data-testid="breath"
          className={`flex size-52 items-center justify-center rounded-full bg-sky transition-transform ease-in-out motion-reduce:scale-100! ${breathingIn && passed !== null ? "scale-100" : "scale-70"}`}
          style={{ transitionDuration: `${breathingIn ? IN : OUT}s` }}
        />
      </div>
      <p className="text-xl font-semibold">{breathingIn ? "Breathe in" : "Breathe out"}</p>
      <p role="timer" className="text-muted tabular-nums">
        {`${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}
      </p>
    </div>
  );
}

/** Keeps the screen on. The browser lets go whenever the app is out of sight, so it asks again on coming back. */
function useAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let gone = false;
    const hold = async () => {
      if (document.visibilityState !== "visible" || !("wakeLock" in navigator)) return;
      const got = await navigator.wakeLock.request("screen").catch(() => null);
      if (gone) void got?.release();
      else lock = got;
    };
    void hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", hold);
      void lock?.release();
    };
  }, []);
}
