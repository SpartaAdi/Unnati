"use client";

import { proofs } from "@/lib/coach/proof";
import { sprintDay } from "@/lib/coach/sprint";
import { useRecords, useSettings } from "@/lib/data-provider";
import { localDate } from "@/lib/day";
import { activeDays, DAY_NAMES, fullWeeks, hardTimes, week } from "@/lib/progress";
import { useEverything } from "@/lib/use-everything";
import { useNow } from "@/lib/use-now";
import { Setting } from "./setting";

/** The days he was here. They and the full weeks only ever grow, so a break costs nothing. */
export function MyProgress() {
  const now = useNow();
  const { timeZone } = useSettings();
  const all = useEverything();
  if (!now) return null;
  const today = localDate(now, timeZone);
  const days = activeDays(all);
  return (
    <Setting title="My days">
      <ul aria-label="This week" className="flex max-w-sm justify-between">
        {week(days, today).map((there, i) => (
          <li key={DAY_NAMES[i]} className="flex flex-col items-center gap-1.5 text-[15px] text-muted">
            <span
              aria-hidden="true"
              className={`flex size-8 items-center justify-center rounded-full ${there ? "bg-good text-ground" : "border-2 border-soft"}`}
            >
              {there && (
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m3.5 8.5 3 3 6-7" />
                </svg>
              )}
            </span>
            <span aria-hidden="true">{DAY_NAMES[i][0]}</span>
            <span className="sr-only">{`${DAY_NAMES[i]}: ${there ? "I was here" : "not here"}`}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4">{`Days I showed up: ${days.length}`}</p>
      <p>{`Full weeks, five days or more: ${fullWeeks(days)}`}</p>
      <ComesNext />
    </Setting>
  );
}

/** The one place that names what is not there yet, and what brings it. */
function ComesNext() {
  const now = useNow()!;
  const { timeZone } = useSettings();
  const checks = useRecords("mood_checks");
  const situations = useRecords("situations");
  const sprints = useRecords("sprints");
  const abilities = useRecords("app_settings")[0]?.abilities;
  const looked = useRecords("profiles").some((p) => p.week?.done);
  const today = localDate(now, timeZone);
  const waiting = [
    !Object.keys(abilities ?? {}).length && ["My levels", "When you make your 30 days"],
    !looked && ["The look back on your week", "Every Sunday from 10 am, once you have been here for three days"],
    !hardTimes(checks, today, timeZone) && ["When it gets hard", "After five hard moments"],
    !proofs(situations, checks).length && ["What I feared, what happened", "After you said how one fear went"],
    !sprints.some((s) => s.starts_on && sprintDay(s.starts_on, today) > 30) && ["Then and now", "After the 30 days of your plan"],
  ].filter((one) => !!one);
  if (!waiting.length) return null;
  return (
    <div className="mt-6">
      <h3 className="font-semibold">What comes next</h3>
      <dl className="mt-1">
        {waiting.map(([name, when]) => (
          <div key={name} className="border-b border-soft py-2.5 last:border-b-0">
            <dt>{name}</dt>
            <dd className="text-[15px] text-muted">{when}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
