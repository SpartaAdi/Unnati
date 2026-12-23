"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { PILLAR_KEYS, PILLARS } from "@/lib/coach/sprint";
import { useRecords, useSettings } from "@/lib/data-provider";
import { addDays, dateLabel, endOf } from "@/lib/day";
import { eq } from "@/lib/progress";
import type { RecordOf } from "@/lib/records";
import { useEverything } from "@/lib/use-everything";
import { ThenAndNow } from "./drives";
import { Scoring } from "./your-week";

const WEEK = { days: 7, least: 3 };
/** Scores from the last week of the plan are still new enough. */
const FRESH_DAYS = 6;

/** After day 30: what changed, and then the next plan. */
export function Graduation({ sprint, onNext }: { sprint: RecordOf<"sprints">; onNext(): void }) {
  const { timeZone } = useSettings();
  const all = useEverything();
  const scored = useRecords("profiles").filter((p) => p.pillar_scores);
  const [scoring, setScoring] = useState(false);
  const { starts_on: start, ends_on: end } = sprint;
  if (!start || !end) return null;

  const then = scored.findLast((p) => p.created_at <= sprint.created_at)?.pillar_scores;
  const now = scored.findLast((p) => p.local_date >= addDays(end, -FRESH_DAYS) && p.created_at > sprint.created_at)?.pillar_scores;
  if (!now)
    return (
      <>
        <p className="mt-4">Score the four areas once more. Then I see what changed.</p>
        <Button className="mt-4" onClick={() => setScoring(true)}>
          Score the four areas
        </Button>
        {scoring && <Scoring onDone={() => setScoring(false)} />}
      </>
    );

  const eqThen = eq(all, timeZone, endOf(addDays(start, 6), timeZone), WEEK)?.score;
  const eqNow = eq(all, timeZone, endOf(end, timeZone), WEEK)?.score;
  const wins = all.wins.filter((w) => w.local_date >= start && w.local_date <= end).length;
  const rows: [string, number | undefined, number][] = PILLAR_KEYS.map((key) => [PILLARS[key].name, then?.[key], now[key]]);
  if (eqThen !== undefined && eqNow !== undefined) rows.push(["EQ score", eqThen, eqNow]);
  return (
    <>
      <table className="mt-5 w-full max-w-sm">
        <thead>
          <tr className="text-[15px] text-muted">
            <td />
            <th scope="col" className="w-20 text-right font-normal">
              Day 1
            </th>
            <th scope="col" className="w-20 text-right font-normal">
              Now
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, before, after]) => (
            <tr key={name} className="border-b border-soft">
              <th scope="row" className="py-2 text-left font-normal">
                {name}
              </th>
              <td className="text-right text-muted tabular-nums">{before ?? "–"}</td>
              <td className="text-right text-lg font-semibold tabular-nums">{after}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {wins > 0 && <p className="mt-4">{`Wins: ${wins}`}</p>}
      <ThenAndNow sunday={end} since={start} />
      <Button className="mt-6" onClick={onNext}>
        Plan the next 30 days
      </Button>
    </>
  );
}

/** What he has finished or replaced. Folded, because the plan of today comes first. */
export function EarlierPlans() {
  const [open, setOpen] = useState(false);
  const old = useRecords("sprints").filter((s) => s.status === "archived").reverse();
  if (!old.length) return null;
  return (
    <div className="mt-4">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-h-11 font-semibold text-muted">
        Earlier plans
      </button>
      {open && (
        <ul>
          {old.map((s) => (
            <li key={s.id} className="border-b border-soft py-3">
              <span className="block break-words">{s.result}</span>
              <span className="text-[15px] text-muted">
                {[s.pillar && PILLARS[s.pillar].name, s.starts_on && `from ${dateLabel(s.starts_on)}`].filter(Boolean).join(", ")}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
