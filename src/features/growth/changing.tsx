"use client";

import { useState } from "react";
import { PLAYBOOK } from "@/lib/coach/playbook";
import { carried } from "@/lib/coach/tally";
import { type DayLine, lastDays, metCalmly, type Move, moves, noticedIn, type WeekLine, weeks } from "@/lib/coach/timeline";
import { useRecords } from "@/lib/data-provider";
import { dateLabel, type LocalDate, shortDate } from "@/lib/day";
import { long, times } from "./words";

const said = ({ good, tough }: { good: number; tough: number }) => `${good} good, ${tough} tough`;

const FEW_WEEKS = 4;

/** The last seven days in one line, or null before the second day. */
export function useChanging(today: LocalDate): string | null {
  const checks = useRecords("mood_checks");
  const days = lastDays(checks, today);
  if (new Set(checks.filter((c) => !c.is_private && c.local_date <= today).map((c) => c.local_date)).size < 2) return null;
  const sum = days.slice(-7).reduce((all, d) => ({ good: all.good + d.good, tough: all.tough + d.tough }), { good: 0, tough: 0 });
  return `Last 7 days: ${said(sum)}`;
}

/** How he changes over time, counted from his entries each time, and only the parts that have something to say. */
export function Changing({ today }: { today: LocalDate }) {
  const checks = useRecords("mood_checks");
  const situations = useRecords("situations");
  const [allWeeks, showAll] = useState(false);
  const profiles = useRecords("profiles");
  const talk = useRecords("talk");
  const days = lastDays(checks, today);
  const all = weeks(checks, situations, today);
  const moving = moves(checks, today);
  const open = carried(situations, today);
  const met = metCalmly(checks, today);
  return (
    <>
      {days.some((d) => d.good || d.tough) && <Days key={today} days={days} />}
      <dl>
        <Moving name="More lately" all={moving.filter((m) => m.now > m.before)} />
        <Moving name="Less lately" all={moving.filter((m) => m.now < m.before)} />
        {open && (
          <Fact name="Until I close something hard">
            {long(open.hours) + (open.before === null ? "" : `, was ${long(open.before)} in the two weeks before`)}
          </Fact>
        )}
        {met && (
          <Fact name="Met calmly">
            {`${times(met.times)} in two weeks${met.before === null ? "" : `, was ${met.before} in the two before`}`}
          </Fact>
        )}
      </dl>
      {all.length > 1 && (
        <>
          <h3 id="week-by-week" className="mt-6 font-semibold">
            Week by week
          </h3>
          <ul aria-labelledby="week-by-week">
            {all.slice(0, allWeeks ? undefined : FEW_WEEKS).map((week) => (
              <Week key={week.from} week={week} today={today} noticed={noticedIn(week, profiles, checks, talk)} />
            ))}
          </ul>
          {!allWeeks && all.length > FEW_WEEKS && (
            <button type="button" onClick={() => showAll(true)} className="mt-2 min-h-11 font-semibold text-muted">
              Show earlier weeks
            </button>
          )}
        </>
      )}
    </>
  );
}

function Fact({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-soft py-3 last:border-b-0">
      <dt className="font-semibold">{name}</dt>
      <dd className="text-muted">{children}</dd>
    </div>
  );
}

function Moving({ name, all }: { name: string; all: Move[] }) {
  if (!all.length) return null;
  return (
    <Fact name={name}>
      {all.map(({ pattern, now, before }) => (
        <span key={pattern} className="block">
          <span className="text-ink">{PLAYBOOK[pattern].name}</span>
          {` ${times(now).toLowerCase()} in 7 days, was ${before}`}
        </span>
      ))}
    </Fact>
  );
}

/** Half the height of the chart. */
const HALF = 56;
/** One entry stays small on quiet days. */
const LEAST_TOP = 4;

/** Good stands above the line, tough hangs below it. A touch or the pointer picks a day, and the line below says it in words. */
function Days({ days }: { days: DayLine[] }) {
  const last = days.length - 1;
  const [touched, pick] = useState<number | null>(null);
  // Until he picks one: the last day with an entry, so today as soon as he has written.
  const picked = touched ?? days.findLastIndex((d) => d.good || d.tough);
  const { date: day, felt } = days[picked];
  const one = HALF / Math.max(LEAST_TOP, ...days.flatMap((d) => [d.good, d.tough]));
  const at = (e: React.PointerEvent) => {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    pick(Math.min(last, Math.max(0, Math.floor(((e.clientX - left) / width) * days.length))));
  };
  const byKey = (e: React.KeyboardEvent) => {
    const to = { ArrowLeft: picked - 1, ArrowDown: picked - 1, ArrowRight: picked + 1, ArrowUp: picked + 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    pick(Math.min(last, Math.max(0, to)));
  };
  const sentence = `${picked === last ? "Today" : dateLabel(day)}: ${said(days[picked])}.${felt.length ? ` ${felt.join(", ")}.` : ""}`;
  return (
    <div className="mt-2">
      {/* The box hides it, not the table: a table keeps its full width and would make the page wider than the phone. */}
      <div className="sr-only">
        <table>
          <caption>14 days</caption>
          <thead>
            <tr>
              {["Day", "Good", "Tough", "Felt"].map((name) => (
                <th key={name} scope="col">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.map(({ date, good, tough, felt }) => (
              <tr key={date}>
                <th scope="row">{dateLabel(date)}</th>
                <td>{good}</td>
                <td>{tough}</td>
                <td>{felt.join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="max-w-md">
        <div className="flex gap-3">
          <div aria-hidden="true" className="flex flex-col justify-around text-[15px] text-muted">
            <span>Good</span>
            <span>Tough</span>
          </div>
          <div
            data-days
            role="slider"
            tabIndex={0}
            aria-label="Day"
            aria-valuemin={1}
            aria-valuemax={days.length}
            aria-valuenow={picked + 1}
            aria-valuetext={sentence}
            className="relative flex flex-1 touch-pan-y rounded-lg"
            onPointerDown={at}
            onPointerMove={at}
            onKeyDown={byKey}
          >
            <div className="absolute inset-x-0 top-1/2 h-px bg-muted/50" />
            {days.map(({ date, good, tough }, i) => (
              <div key={date} className={`flex flex-1 flex-col items-center rounded-lg ${i === picked ? "bg-soft" : ""}`}>
                <Bar className="items-end" bar="rounded-t-[4px] bg-good" height={good * one} />
                <Bar className="items-start" bar="rounded-b-[4px] bg-tough" height={tough * one} />
              </div>
            ))}
          </div>
        </div>
      </div>
      <p data-day-said aria-hidden="true" className="mt-2 text-[15px] text-muted wrap-anywhere">
        {sentence}
      </p>
    </div>
  );
}

function Bar({ className, bar, height }: { className: string; bar: string; height: number }) {
  return (
    <div className={`flex w-3 ${className}`} style={{ height: HALF + 4 }}>
      <div className={`w-full ${bar}`} style={{ height }} />
    </div>
  );
}

function Week({ week, today, noticed }: { week: WeekLine; today: LocalDate; noticed: string | null }) {
  const [open, setOpen] = useState(false);
  const text = (
    <>
      <span className="block font-semibold">{week.to === today ? "This week" : `${shortDate(week.from)} to ${shortDate(week.to)}`}</span>
      <span className="block text-muted">
        {`${said(week)}.${week.top ? ` Mostly ${PLAYBOOK[week.top].name}.` : ""}${week.hours === null ? "" : ` Closed after ${long(week.hours)}.`}`}
      </span>
    </>
  );
  if (!noticed) return <li className="border-b border-soft py-3 last:border-b-0">{text}</li>;
  return (
    <li className="border-b border-soft last:border-b-0">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-h-14 w-full py-3 text-left">
        {text}
        {!open && <span className="block text-[15px] font-semibold text-muted">What stood out</span>}
      </button>
      {open && <p className="break-words pb-4">{noticed}</p>}
    </li>
  );
}
