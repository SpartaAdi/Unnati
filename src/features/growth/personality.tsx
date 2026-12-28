"use client";

import { useState } from "react";
import { Bar } from "@/components/ui/bar";
import { Button } from "@/components/ui/button";
import { useAi } from "@/features/coach/coach-provider";
import { StatementsDialog } from "@/features/talk/statements";
import { openRound, rounds, TRAIT_KEYS, TRAITS, traitsDue } from "@/lib/coach/traits";
import { useRecords } from "@/lib/data-provider";
import { dateLabel, type LocalDate } from "@/lib/day";

/** A scale from 1 to 5 in words. Near the middle, neither end is true. */
const inWords = (trait: keyof typeof TRAITS, score: number) =>
  score >= 3.5 ? TRAITS[trait].high : score <= 2.5 ? TRAITS[trait].low : "A bit of both";
const LEAST = 0.25;
/** Then against now, in words. A quarter of a step is one answer in twenty, one line further. */
const moved = (then: number, now: number) => (Math.abs(now - then) < LEAST ? "as before" : now > then ? "more than before" : "less than before");

/** How he sees himself: five scales and no type, with the first round next to the newest. `asks`: false while the talk still comes first. */
export function Personality({ today, asks }: { today: LocalDate; asks: boolean }) {
  const rows = useRecords("traits");
  const { paused } = useAi();
  const [open, setOpen] = useState(false);
  const all = rounds(rows);
  const now = all.at(-1);
  const then = all.length > 1 ? all[0] : null;
  const due = !paused && (traitsDue(rows, today) || !!openRound(rows, today));
  if (!now && !(due && asks)) return null;
  return (
    <section aria-labelledby="how-i-see-myself" className="mt-7">
      <h3 id="how-i-see-myself" className="font-semibold">
        How I see myself
      </h3>
      {now ? (
        <>
          <dl className="mt-3 flex flex-col gap-4">
            {TRAIT_KEYS.map((trait) => (
              <div key={trait}>
                <div className="grid grid-cols-[6.5rem_1fr] items-center gap-4">
                  <dt>{TRAITS[trait].name}</dt>
                  <dd>
                    <Bar share={(now.scores[trait] - 1) / 4} />
                  </dd>
                </div>
                <dd className="text-[15px] text-muted">
                  {inWords(trait, now.scores[trait])}
                  {then && `, ${moved(then.scores[trait], now.scores[trait])}`}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-[15px] text-muted">
            {then ? `Your own answers of ${dateLabel(then.date)} and ${dateLabel(now.date)}` : `Your own answers of ${dateLabel(now.date)}`}
          </p>
        </>
      ) : (
        <p className="mt-1 text-muted">Twenty statements, one tap each.</p>
      )}
      {due && (
        <Button variant="quiet" className="mt-4" onClick={() => setOpen(true)}>
          {now ? "Answer them again" : "Answer them"}
        </Button>
      )}
      {open && <StatementsDialog onClose={() => setOpen(false)} />}
    </section>
  );
}
