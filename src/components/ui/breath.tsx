"use client";

import { useEffect, useEffectEvent, useState } from "react";

/** Seconds. Out is longer than in, because that is what calms. */
const IN = 4;
const OUT = 6;

/** Goes by the clock, so it ends on time even if the phone was asleep in between. */
export function Breath({ seconds, onOver }: { seconds: number; onOver(): void }) {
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
