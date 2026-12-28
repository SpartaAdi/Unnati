"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Icon } from "@/components/shell/icons";
import { Button } from "@/components/ui/button";
import { FIELD } from "@/components/ui/field";
import { useSession, useSettings, useStore } from "@/lib/data-provider";
import { clockLabel } from "@/lib/day";
import { type DeviceState, deviceState, onDeviceChange, onlyWhileOpen, sendOne, turnOff, turnOn } from "@/lib/reminders/device";
import { EVENING_SLOT, fromClock, savedTimes, type Times, timesProblem, toClock, withOneMore } from "@/lib/reminders/slots";
import { Setting } from "./setting";

const NAMES = ["First", "Second", "Third"];
const AGAIN = [5, 10, 15] as const;
/** From the start: a reminder that he misses comes again. */
const USUAL = { repeat_minutes: 10, repeat_count: 2 } as const;

/** What stands in the fields. null is a check-in he removed, an empty text one he is still typing. */
type Typed = (string | null)[];
const read = (typed: Typed) => typed.map((text) => (text === null ? null : fromClock(text))) as Times;
const written = (times: Times): Typed => times.map((t) => (t === null ? null : toClock(t)));

/** Saves as soon as the times make sense. Until then it keeps what he typed and says what is wrong. */
function TimeFields() {
  const { times, change } = useSettings();
  const [typed, setTyped] = useState<Typed | null>(null);
  const [full, setFull] = useState(false);
  const add = useRef<HTMLButtonElement>(null);
  const id = useId();
  const shown = typed ?? written(times);
  const problem = typed && timesProblem(read(typed));
  const checkIns = shown.flatMap((text, slot) => (text === null || slot === EVENING_SLOT ? [] : [slot]));
  const nameOf = (slot: number) => (slot === EVENING_SLOT ? "Evening" : checkIns.length === 1 ? "Check-in" : NAMES[checkIns.indexOf(slot)]);

  function put(next: Typed) {
    setFull(false);
    setTyped(next);
    const wanted = read(next);
    return timesProblem(wanted) ? null : change({ slot_times: savedTimes(wanted) });
  }
  /** A tap is done at once, so from then on the fields follow what is saved, also on his other device. */
  const tapped = (next: Typed) => void put(next)?.then(() => setTyped((now) => (now === next ? null : now)));

  function remove(slot: number) {
    flushSync(() => tapped(shown.with(slot, null)));
    add.current?.focus();
  }
  function oneMore() {
    const more = withOneMore(read(shown));
    if (!more) return setFull(true);
    const next = written(more);
    const slot = next.findIndex((text, i) => text !== null && shown[i] === null);
    flushSync(() => tapped(next));
    // The button is gone once all three are there.
    if (!add.current) document.getElementById(`${id}${slot}`)?.focus();
  }
  return (
    <div>
      <div className="grid grid-cols-2 gap-4">
        {shown.map((text, slot) => {
          if (text === null) return null;
          const minutes = fromClock(text);
          return (
            <div key={slot} className="min-w-0">
              <div className="flex items-center justify-between">
                <label htmlFor={`${id}${slot}`} className="block font-semibold">
                  {nameOf(slot)}
                </label>
                {slot !== EVENING_SLOT && (
                  <button
                    type="button"
                    aria-label={Number.isNaN(minutes) ? "Remove this check-in" : `Remove the ${clockLabel(minutes)} check-in`}
                    onClick={() => remove(slot)}
                    className="-my-3 flex size-11 shrink-0 items-center justify-center rounded-full text-muted"
                  >
                    <Icon name="close" />
                  </button>
                )}
              </div>
              <input
                id={`${id}${slot}`}
                type="time"
                value={text}
                onChange={(e) => void put(shown.with(slot, e.target.value))}
                onBlur={() => problem || setTyped(null)}
                aria-describedby={problem ? `${id}problem` : undefined}
                className={`${FIELD} min-w-0`}
              />
            </div>
          );
        })}
      </div>
      <p id={`${id}problem`} role="status" className="mt-3 empty:hidden">
        {problem ? `Not saved yet. ${problem}` : full && "There is no room between them. Move one of them first."}
      </p>
      {checkIns.length < NAMES.length && (
        <Button ref={add} variant="quiet" disabled={!!problem} onClick={oneMore} className="mt-4">
          Add a check-in
        </Button>
      )}
    </div>
  );
}

function Repeats() {
  const { repeatMinutes, repeatCount, change } = useSettings();
  const id = useId();
  return (
    <div className="flex flex-col gap-4">
      <div>
        <label htmlFor={id} className="block font-semibold">
          If I miss one
        </label>
        <select
          id={id}
          value={repeatMinutes ?? 0}
          onChange={(e) => {
            const minutes = AGAIN.find((m) => m === Number(e.target.value)) ?? null;
            // The count is saved also with "Don't remind me again". It says that he has chosen.
            void change({ repeat_minutes: minutes, repeat_count: repeatCount });
          }}
          className={FIELD}
        >
          <option value={0}>Don&apos;t remind me again</option>
          {AGAIN.map((minutes) => (
            <option key={minutes} value={minutes}>
              Again after {minutes} minutes
            </option>
          ))}
        </select>
      </div>
      {repeatMinutes && (
        <div>
          <label htmlFor={`${id}count`} className="block font-semibold">
            How often
          </label>
          <select
            id={`${id}count`}
            value={repeatCount}
            onChange={(e) => change({ repeat_count: e.target.value === "2" ? 2 : 1 })}
            className={FIELD}
          >
            <option value={1}>Once</option>
            <option value={2}>Twice</option>
          </select>
        </div>
      )}
    </div>
  );
}

const WHY_NOT: Partial<Record<DeviceState, string>> = {
  blocked: "Notifications are blocked. Allow Unnati in your device's notification settings.",
  needs_home_screen:
    "On iPhone, first add Unnati to your Home Screen: tap Share, then Add to Home Screen. Open it from there and come back here.",
  unsupported: "This browser can't show reminders.",
};

function ThisDevice() {
  const { refresh } = useSession();
  const { all } = useStore();
  const { change } = useSettings();
  const [state, setState] = useState<DeviceState | null>(null);
  const [said, setSaid] = useState("");
  const [sending, setSending] = useState(false);
  const look = useCallback(() => void deviceState().then(setState), []);

  // He may have changed it in the phone's settings and come back.
  useEffect(() => {
    look();
    const stop = onDeviceChange(look);
    window.addEventListener("focus", look);
    document.addEventListener("visibilitychange", look);
    return () => {
      stop();
      window.removeEventListener("focus", look);
      document.removeEventListener("visibilitychange", look);
    };
  }, [look]);

  async function send() {
    setSaid("");
    setSending(true);
    const arrived = await sendOne().finally(() => setSending(false));
    setSaid(arrived ? "Sent." : "It didn't arrive. Try again in a minute.");
  }
  async function switchOn() {
    setSaid("");
    const now = await turnOn();
    if (now === "failed") return setSaid("Couldn't switch it on. Check your connection and try again.");
    setState(now);
    if (now !== "on") return;
    // Only when it is sure that he has not chosen, here or on another device.
    const usual = refresh().then((fresh) => {
      const saved = all("app_settings")[0];
      if (fresh && !saved?.repeat_minutes && !saved?.repeat_count) return change(USUAL);
    });
    await Promise.all([send(), usual]);
  }

  if (!state) return null;
  return (
    <div className="flex flex-col items-start gap-3">
      {state === "off" && <Button onClick={switchOn}>Remind me on this device</Button>}
      {state === "on" && (
        <>
          <p className="font-semibold">On for this device.</p>
          <div className="flex flex-wrap gap-3">
            <Button variant="quiet" disabled={sending} onClick={send}>
              {sending ? "Sending…" : "Send one now"}
            </Button>
            <Button
              variant="quiet"
              onClick={() => {
                setSaid("");
                return turnOff();
              }}
            >
              Turn off
            </Button>
          </div>
          {onlyWhileOpen() && (
            <p className="text-[15px] text-muted">
              Here they come only while this browser is running. To get them with everything closed, open Unnati in Safari, choose
              File, then Add to Dock, and switch reminders on there. Then turn them off here.
            </p>
          )}
        </>
      )}
      {WHY_NOT[state] && <p>{WHY_NOT[state]}</p>}
      <p role="status" className="empty:hidden">
        {said}
      </p>
    </div>
  );
}

export function Reminders() {
  const { status } = useSession();
  return (
    <Setting title="Reminders" hint="Your check-ins and the evening. Skipped if you have just written.">
      {/* A change made before the saved data is open would be lost. */}
      <fieldset disabled={status !== "ready"} className="flex min-w-0 max-w-sm flex-col gap-5">
        <ThisDevice />
        <TimeFields />
        <Repeats />
      </fieldset>
    </Setting>
  );
}
