"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Chips } from "@/components/ui/chips";
import { Dialog } from "@/components/ui/dialog";
import { useAi } from "@/features/coach/coach-provider";
import { useReview } from "@/features/sunday/use-review";
import { type Area, areas, change, FACTS, lastScores, scoringDue } from "@/lib/coach/areas";
import { PILLAR_KEYS, PILLARS } from "@/lib/coach/sprint";
import { lastSunday } from "@/lib/coach/week";
import { useRecords, useSettings, useStore } from "@/lib/data-provider";
import { dateLabel, type LocalDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";
import { useNow } from "@/lib/use-now";
import { LIFE_NOW, Sliders } from "./sliders";

/** The four numbers of the newest scoring, in one line. */
export const areasLine = ({ newest }: NonNullable<ReturnType<typeof areas>>) =>
  PILLAR_KEYS.map((key) => `${PILLARS[key].name} ${newest.pillar_scores![key]}`).join(", ");

/** From the first scoring on. The app measures nothing here: these are his own numbers. */
export function AreasTable({ today }: { today: LocalDate }) {
  const now = useNow();
  const { timeZone } = useSettings();
  const profiles = useRecords("profiles");
  const evenings = useRecords("evenings");
  const sprint = useRecords("sprints").findLast((s) => s.status === "active");
  const { paused } = useAi();
  const review = useReview();
  const [open, setOpen] = useState<"new" | "change" | null>(null);
  const all = areas(profiles);
  if (!all || !now) return null;
  const { dates, rows, newest } = all;
  // While the look back on the week waits, it asks for them.
  const due = !paused && !review && scoringDue(profiles, { sunday: lastSunday(now, timeZone, evenings), today, sprint });
  return (
    <>
      <div className="flex min-h-11 items-center justify-between gap-4">
        <p className="text-muted">0 to 10, as you see it.</p>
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
    </>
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
export function useScoring(was: RecordOf<"profiles"> | null = null) {
  const { put } = useStore();
  const profiles = useRecords("profiles");
  const area = useRecords("sprints").findLast((s) => s.status === "active")?.pillar;
  const before = was?.pillar_scores?.days;
  const [scores, setScores] = useState(() => lastScores(profiles));
  const [days, setDays] = useState<string | null>(() => (area && before?.[area] != null ? String(before[area]) : null));
  return {
    fields: (
      <div className="flex flex-col gap-7">
        <Sliders scores={scores} onChange={setScores} />
        {area && <Chips label={FACTS[area].ask} options={DAYS} value={days} onPick={setDays} />}
      </div>
    ),
    async save() {
      const said = days === SKIP ? null : Number(days);
      // Null only takes back what he had said. A question he skipped leaves no trace.
      const facts = { ...before, ...(area && days !== null && (said !== null || before?.[area] != null) && { [area]: said }) };
      await put("profiles", {
        ...(was && { id: was.id }),
        pillar_scores: { ...scores, ...(Object.keys(facts).length > 0 && { days: facts }) },
      });
    },
  };
}

export function Scoring({ was = null, onDone }: { was?: RecordOf<"profiles"> | null; onDone(): void }) {
  const { fields, save } = useScoring(was);
  return (
    <Dialog page open onClose={onDone} title={LIFE_NOW}>
      {fields}
      <Button className="mt-8" onClick={() => save().then(onDone)}>
        Save
      </Button>
    </Dialog>
  );
}
