"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ABILITIES, levelsNow } from "@/lib/coach/abilities";
import { endScores } from "@/lib/coach/areas";
import { PILLAR_KEYS, PILLARS } from "@/lib/coach/sprint";
import { useRecords } from "@/lib/data-provider";
import { dateLabel } from "@/lib/day";
import type { RecordOf } from "@/lib/records";
import { Scoring } from "./areas";
import { ThenAndNow } from "./comes-up";
import { useLevels } from "./use-levels";

/** After day 30: what changed, and then the next plan. */
export function Graduation({ sprint, onNext }: { sprint: RecordOf<"sprints">; onNext(): void }) {
  const scored = useRecords("profiles").filter((p) => p.pillar_scores);
  const settings = useRecords("app_settings")[0];
  const proofs = useRecords("proofs");
  const checks = useRecords("mood_checks");
  const wins = useRecords("wins");
  const levels = useLevels();
  const [scoring, setScoring] = useState(false);
  const { starts_on: start, ends_on: end } = sprint;
  if (!start || !end) return null;

  const then = scored.findLast((p) => p.created_at <= sprint.created_at)?.pillar_scores;
  const now = endScores(sprint, scored);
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

  const before = levelsNow({ settings, sprint, proofs, checks, today: start });
  const kept = wins.filter((w) => w.local_date >= start && w.local_date <= end).length;
  const rows: [string, number | undefined, number][] = [
    ...levels.map((a): [string, number | undefined, number] => [ABILITIES[a.ability].name, before.find((b) => b.ability === a.ability)?.level, a.level]),
    ...PILLAR_KEYS.map((key): [string, number | undefined, number] => [PILLARS[key].name, then?.[key], now[key]]),
  ];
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
          {rows.map(([name, first, last]) => (
            <tr key={name} className="border-b border-soft last:border-b-0">
              <th scope="row" className="py-2 text-left font-normal">
                {name}
              </th>
              <td className="text-right text-muted tabular-nums">{first ?? "–"}</td>
              <td className="text-right text-lg font-semibold tabular-nums">{last}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {levels.length > 0 && <p className="mt-2 text-[15px] text-muted">Levels go from 1 to 5, the four areas from 0 to 10.</p>}
      {kept > 0 && <p className="mt-4">{`Wins: ${kept}`}</p>}
      <ThenAndNow until={end} since={start} />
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
            <li key={s.id} className="border-b border-soft py-3 last:border-b-0">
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
