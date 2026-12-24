"use client";

import { useState } from "react";
import { aside } from "@/features/write/views";
import { drivers } from "@/lib/coach/drives";
import { proofs } from "@/lib/coach/proof";
import { sprintDay } from "@/lib/coach/sprint";
import { lastSunday, weekToShow } from "@/lib/coach/week";
import { useRecords, useSettings } from "@/lib/data-provider";
import { localDate } from "@/lib/day";
import { activeDays, DAY_NAMES, ENOUGH_DAYS, eq, fullWeeks, hardTimes, level, POINTS, points, week } from "@/lib/progress";
import { useEverything } from "@/lib/use-everything";
import { useNow } from "@/lib/use-now";

/** What he has done here. The days and full weeks only ever grow, so a break costs nothing. */
export function MyProgress() {
  const now = useNow();
  const { timeZone } = useSettings();
  const all = useEverything();
  const [how, setHow] = useState(false);
  if (!now) return null;
  const today = localDate(now, timeZone);
  const sum = points(all);
  const { n, name, from, next } = level(sum);
  const days = activeDays(all);
  const full = fullWeeks(days);
  return (
    <section aria-labelledby="my-progress" className="w-full max-w-xl">
      <h2 id="my-progress" className="text-xl font-semibold">
        My progress
      </h2>
      <p className="mt-2 text-2xl font-semibold leading-tight">{`Level ${n}: ${name}`}</p>
      <div aria-hidden="true" className="mt-3 h-2 overflow-hidden rounded-full bg-soft">
        <div className="h-full rounded-full bg-good" style={{ width: `${((sum - from) / (next - from)) * 100}%` }} />
      </div>
      <p className="mt-2 text-muted tabular-nums">{`${sum.toLocaleString("en")} of ${next.toLocaleString("en")} points`}</p>

      <ul aria-label="This week" className="mt-6 flex max-w-sm justify-between">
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
      <p>{`Full weeks, five days or more: ${full}`}</p>

      <button type="button" aria-expanded={how} onClick={() => setHow(!how)} className={`mt-2 ${aside}`}>
        How points work
      </button>
      {how && (
        <>
          <p className="mt-1 text-muted">Points are for noticing and doing. How you felt never matters.</p>
          <dl className="mt-3 max-w-md">
            {Object.values(POINTS).map(([what, worth]) => (
              <div key={what} className="flex justify-between gap-4 border-b border-soft py-2">
                <dt>{what}</dt>
                <dd className="font-semibold tabular-nums">{worth}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      <ComesNext />
    </section>
  );
}

/** The one place that names what is not there yet, and what brings it. */
function ComesNext() {
  const now = useNow()!;
  const { timeZone } = useSettings();
  const all = useEverything();
  const sprints = useRecords("sprints");
  const { mood_checks: checks, situations, evenings } = all;
  const today = localDate(now, timeZone);
  const waiting = [
    !weekToShow(now, timeZone, checks, evenings) && ["Your week", "Sunday evening, after three written entries"],
    !eq(all, timeZone, now) && ["EQ score", `After ${ENOUGH_DAYS} days here`],
    !hardTimes(checks, today, timeZone) && ["When it gets hard", "After five hard moments"],
    !drivers({ checks, situations, timeZone }, lastSunday(now, timeZone, evenings)).length && [
      "What drives me",
      "After three hard moments of the same kind, on three days",
    ],
    !proofs(situations, checks).length && ["What I feared, what happened", "After you said how one fear went"],
    !sprints.some((s) => s.starts_on && sprintDay(s.starts_on, today) > 30) && ["Then and now", "After the 30 days of your plan"],
  ].filter((one) => !!one);
  if (!waiting.length) return null;
  return (
    <div className="mt-6">
      <h3 className="font-semibold">What comes next</h3>
      <dl className="mt-1">
        {waiting.map(([name, when]) => (
          <div key={name} className="border-b border-soft py-2.5">
            <dt>{name}</dt>
            <dd className="text-[15px] text-muted">{when}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
