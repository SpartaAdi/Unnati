"use client";

import { useState } from "react";
import { Line } from "@/components/ui/line";
import { EntryList } from "@/features/entries/entry-list";
import { aside } from "@/features/write/views";
import { ACTIVITIES, whatLifts } from "@/lib/coach/activities";
import { type ComesUp, comesUp, thenAndNow } from "@/lib/coach/comes-up";
import { PLAYBOOK, STEPS } from "@/lib/coach/playbook";
import { chance, type Coming, planFor, topPatterns, whatHelps, whereText } from "@/lib/coach/tally";
import { useRecords, useSettings } from "@/lib/data-provider";
import type { LocalDate } from "@/lib/day";
import { HardTimesGrid } from "./hard-times";
import { long, times, whereAndWhen } from "./words";

const DAYS = 30;
const MOST = 5;

/** What came up in the last 30 days, the most frequent first. */
export function useComing(today: LocalDate): Coming[] {
  const checks = useRecords("mood_checks");
  return topPatterns(checks, today, DAYS)
    .sort((a, b) => b.count - a.count)
    .slice(0, MOST);
}
export const comingLine = ({ pattern, count, place }: Coming) => `${PLAYBOOK[pattern].name}, ${times(count).toLowerCase()}${whereText(count, place)}`;

/** Each with where and when, how long it stays, and his plan for it. Below: when in the week it gets hard. */
export function KeepsComingUp({ today }: { today: LocalDate }) {
  const { timeZone } = useSettings();
  const checks = useRecords("mood_checks");
  const situations = useRecords("situations");
  const more = comesUp({ checks, situations, timeZone }, today);
  return (
    <div className="parts">
      <div>
        <p className="mb-2 text-[15px] text-muted">{`Last ${DAYS} days`}</p>
        <ul>
          {useComing(today).map((coming) => (
            <One key={coming.pattern} coming={coming} more={more.find((m) => m.pattern === coming.pattern)} />
          ))}
        </ul>
      </div>
      <HardTimesGrid today={today} />
    </div>
  );
}

function One({ coming: { pattern, count, handled, place }, more }: { coming: Coming; more?: ComesUp }) {
  const sprint = useRecords("sprints").findLast((s) => s.status === "active") ?? null;
  const [open, setOpen] = useState(false);
  const where = more && whereAndWhen(more.place, more.part);
  return (
    <li className="border-b border-soft py-4 last:border-b-0">
      <h3 className="text-lg font-semibold">{PLAYBOOK[pattern].name}</h3>
      <p className="text-muted">
        {[`${times(count)}${where ? "" : whereText(count, place)}`, handled > 0 && `Handled ${handled === 1 ? "once" : `${handled} times`}`]
          .filter(Boolean)
          .join(". ")}
      </p>
      {more && (
        <>
          <dl className="mt-3 flex flex-col gap-3 text-[17px] leading-snug">
            {where && <Line name="When">{where}</Line>}
            {more.hours !== null && <Line name="It stays">{`About ${long(more.hours)}`}</Line>}
            <Line name="My plan">{planFor(pattern, sprint)}</Line>
          </dl>
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`mt-1 ${aside}`}>
            {open ? "Hide them" : "Show them"}
          </button>
          {open && <EntryList ids={[...more.entries, ...more.proof.calm]} title={PLAYBOOK[pattern].name} titled={false} />}
        </>
      )}
    </li>
  );
}

/** The thirty seconds and the activities, by what made it lighter. */
export function useHelps(): { name: string; helped: number; tried: number }[] {
  const checks = useRecords("mood_checks");
  const activities = useRecords("activities");
  return [
    ...whatHelps(checks).map(({ step, ...n }) => ({ name: STEPS[step].name, ...n })),
    ...whatLifts(activities).map(({ activity, ...n }) => ({ name: ACTIVITIES[activity].name, ...n })),
  ].sort((a, b) => chance(b.helped, b.tried) - chance(a.helped, a.tried));
}
export const helpLine = ({ helped, tried }: { helped: number; tried: number }) => `Lighter ${helped} of ${tried} ${tried === 1 ? "time" : "times"}`;

export function WhatHelps() {
  return (
    <ul>
      {useHelps().map((one) => (
        <li key={one.name} className="border-b border-soft py-3 last:border-b-0">
          <span className="block font-semibold">{one.name}</span>
          <span className="text-muted">{helpLine(one)}</span>
        </li>
      ))}
    </ul>
  );
}

/** How long hard things stayed, and how often he said it the same day: the beginning of his plan against its end. */
export function ThenAndNow({ until, since }: { until: LocalDate; since?: LocalDate }) {
  const { timeZone } = useSettings();
  const found = thenAndNow(useRecords("situations"), timeZone, until, since);
  if (!found) return null;
  const { hours, same } = found;
  return (
    <section aria-labelledby="then-and-now" className="mt-6">
      <h3 id="then-and-now" className="font-semibold">
        Then and now
      </h3>
      {hours && <p className="mt-1">{`Hard moments stayed for ${long(hours[0])}. Now ${long(hours[1])}.`}</p>}
      {same && <p className="mt-1">{`When I chose to say it, I said it the same day: ${same[0].join(" of ")}. Now ${same[1].join(" of ")}.`}</p>}
    </section>
  );
}
