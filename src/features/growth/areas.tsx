"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Chips } from "@/components/ui/chips";
import { Dialog } from "@/components/ui/dialog";
import { useGemini } from "@/features/coach/coach-provider";
import { type Area, areas, change, FACTS, lastScores, scoringDue } from "@/lib/coach/areas";
import { PILLARS } from "@/lib/coach/sprint";
import { lastSunday } from "@/lib/coach/week";
import { useRecords, useSettings, useStore } from "@/lib/data-provider";
import { dateLabel, type LocalDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";
import { useNow } from "@/lib/use-now";
import { Sliders } from "./setup";
import { useWeek } from "./use-week";

/** From the first scoring on. The app measures nothing here: these are his own numbers. */
export function FourAreas({ today }: { today: LocalDate }) {
  const now = useNow();
  const { timeZone } = useSettings();
  const profiles = useRecords("profiles");
  const evenings = useRecords("evenings");
  const sprint = useRecords("sprints").findLast((s) => s.status === "active");
  const { paused } = useGemini();
  /** In a week with enough entries, the button stands in "Your week". */
  const inWeek = useWeek();
  const [open, setOpen] = useState<"new" | "change" | null>(null);
  const all = areas(profiles);
  if (!all || !now) return null;
  const { dates, rows, newest } = all;
  const due = !paused && !inWeek && scoringDue(profiles, { sunday: lastSunday(now, timeZone, evenings), today, sprint });
  return (
    <section aria-labelledby="four-areas">
      <div className="flex min-h-11 items-center justify-between gap-4">
        <h2 id="four-areas" className="text-xl font-semibold">
          My four areas
        </h2>
        {newest.local_date === today && (
          <button type="button" onClick={() => setOpen("change")} className="-mr-2 min-h-11 px-2 font-semibold text-muted">
            Change
          </button>
        )}
      </div>
      <table className="mt-1 w-full">
        <thead>
          <tr>
            {["Area", ...dates.map(dateLabel), ...(dates.length > 1 ? ["Change"] : [])].map((name) => (
              // Only the words are hidden. A hidden row would leave the table, and VoiceOver would lose the dates.
              <th key={name} scope="col">
                <span className="sr-only">{name}</span>
              </th>
            ))}
          </tr>
        </thead>
        {rows.map((area) => (
          <Rows key={area.pillar} {...area} />
        ))}
      </table>
      <p className="mt-3 text-[15px] text-muted">
        {dates.length > 1 ? `From ${dateLabel(dates[0])} to ${dateLabel(dates.at(-1)!)}` : `Scored on ${dateLabel(dates[0])}`}
      </p>
      {due && (
        <Button variant="quiet" className="mt-4" onClick={() => setOpen("new")}>
          Score the four areas
        </Button>
      )}
      {open && <Scoring was={open === "change" ? newest : null} onDone={() => setOpen(null)} />}
    </section>
  );
}

const last = "font-semibold text-ink";

function Rows({ pillar, scores, days }: Area) {
  return (
    <tbody className="border-b border-soft">
      <tr className="align-baseline">
        <th scope="row" className={`text-left font-semibold ${days ? "pt-3" : "py-3"}`}>
          {PILLARS[pillar].name}
        </th>
        <Numbers values={scores} />
      </tr>
      {days && (
        <tr className="align-baseline text-[15px]">
          <th scope="row" className="pb-3 pr-2 text-left font-normal text-muted">
            {FACTS[pillar].row}
          </th>
          <Numbers values={days} />
        </tr>
      )}
    </tbody>
  );
}

function Numbers({ values }: { values: (number | null)[] }) {
  return (
    <>
      {values.map((value, i) => (
        <td key={i} className={`w-6.5 text-right tabular-nums ${i === values.length - 1 ? last : "text-muted"}`}>
          {value ?? "–"}
        </td>
      ))}
      {values.length > 1 && <td className="w-15 whitespace-nowrap text-right text-[15px] text-muted">{change(values)}</td>}
    </>
  );
}

const SKIP = "skip";
const DAYS = [...["0", "1", "2", "3", "4", "5", "6", "7"].map((n) => [n, n] as const), [SKIP, "Leave out"] as const];

/** The four sliders, and one fact for the area of his plan. A row of their own: a weekly row can be older than the last setup. */
export function Scoring({ was = null, onDone }: { was?: RecordOf<"profiles"> | null; onDone(): void }) {
  const { put } = useStore();
  const profiles = useRecords("profiles");
  const area = useRecords("sprints").findLast((s) => s.status === "active")?.pillar;
  const before = was?.pillar_scores?.days;
  const [scores, setScores] = useState(() => lastScores(profiles));
  const [days, setDays] = useState<string | null>(() => (area && before?.[area] != null ? String(before[area]) : null));
  return (
    <Dialog page open onClose={onDone} title="How is life now?">
      <Sliders
        scores={scores}
        action="Save"
        onChange={setScores}
        onNext={async () => {
          const said = days === SKIP ? null : Number(days);
          // Null only takes back what he had said. A question he skipped leaves no trace.
          const facts = { ...before, ...(area && days !== null && (said !== null || before?.[area] != null) && { [area]: said }) };
          await put("profiles", {
            ...(was && { id: was.id }),
            pillar_scores: { ...scores, ...(Object.keys(facts).length > 0 && { days: facts }) },
          });
          onDone();
        }}
      >
        {area && <Chips label={FACTS[area].ask} options={DAYS} value={days} onPick={setDays} />}
      </Sliders>
    </Dialog>
  );
}
