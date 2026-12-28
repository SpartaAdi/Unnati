"use client";

import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { useAi } from "@/features/coach/coach-provider";
import { EntryList } from "@/features/entries/entry-list";
import { NoteForm } from "@/features/notes/note-form";
import { MyWeeks, useWeeks } from "@/features/sunday/week-text";
import { useProofs } from "@/features/write/proof";
import { aside } from "@/features/write/views";
import { areas } from "@/lib/coach/areas";
import { pageDay } from "@/lib/coach/journal";
import { proofLine } from "@/lib/coach/proof";
import { useRecords } from "@/lib/data-provider";
import { dateLabel, type LocalDate } from "@/lib/day";
import { AreasTable, areasLine } from "./areas";
import { Changing, useChanging } from "./changing";
import { comingLine, helpLine, KeepsComingUp, useComing, useHelps, WhatHelps } from "./comes-up";
import { Fears } from "./fears";
import { Section } from "./section";

interface Row {
  name: string;
  /** What he would find there, in one line. */
  line: string;
  page: React.ReactNode;
}

/** One line each, and only what has something to say. A tap opens it. */
export function LookCloser({ today }: { today: LocalDate }) {
  const { paused } = useAi();
  const coming = useComing(today);
  const [helps] = useHelps();
  const proofs = useProofs();
  const changing = useChanging(today);
  const four = areas(useRecords("profiles"));
  const [week] = useWeeks();
  const wins = useRecords("wins");
  const past = usePastDays(today);
  const [open, setOpen] = useState<string | null>(null);

  const rows: (Row | false)[] = [
    coming.length > 0 && { name: "What keeps coming up", line: comingLine(coming[0]), page: <KeepsComingUp today={today} /> },
    !!helps && { name: "What helps me", line: `${helps.name}. ${helpLine(helps)}`, page: <WhatHelps /> },
    !paused && proofs.length > 0 && { name: "What I feared, what happened", line: proofLine(proofs), page: <Fears /> },
    !!week && { name: "My weeks", line: week.week?.noticed || week.week?.worked || "", page: <MyWeeks /> },
    changing !== null && { name: "How I'm changing", line: changing, page: <Changing today={today} /> },
    !!four && { name: "My four areas", line: areasLine(four), page: <AreasTable today={today} /> },
    { name: "Wins", line: wins.length ? `${wins.length} so far` : "The same old situation, handled in a new way", page: <Wins /> },
    past.length > 0 && { name: "Past days", line: `Back to ${dateLabel(past.at(-1)!)}`, page: <PastDays today={today} /> },
  ];
  const shown = rows.filter((row) => !!row);
  const one = shown.find((row) => row.name === open);
  return (
    <Section title="Look closer">
      <ul>
        {shown.map(({ name, line }) => (
          <li key={name} className="border-b border-soft last:border-b-0">
            <button type="button" onClick={() => setOpen(name)} className="flex min-h-14 w-full items-center gap-4 py-3 text-left">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{name}</span>
                <span className="line-clamp-2 break-words text-muted">{line}</span>
              </span>
              <svg aria-hidden="true" width="10" height="16" viewBox="0 0 10 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted">
                <path d="m2 2 6 6-6 6" />
              </svg>
            </button>
          </li>
        ))}
      </ul>
      <Dialog page reading open={!!one} onClose={() => setOpen(null)} title={one?.name ?? ""}>
        {one && <div key={one.name}>{one.page}</div>}
      </Dialog>
    </Section>
  );
}

function Wins() {
  const wins = [...useRecords("wins")].reverse();
  const [open, setOpen] = useState<"new" | string | null>(null);
  const entry = wins.find((w) => w.id === open);
  const close = () => setOpen(null);
  return (
    <>
      <div className="flex min-h-11 items-center justify-between gap-4">
        <p className="text-muted">Same situation, new behaviour.</p>
        <button type="button" onClick={() => setOpen("new")} className={`-mr-2 px-2 ${aside}`}>
          Add
        </button>
      </div>
      <ul>
        {wins.map((win) => (
          <li key={win.id} className="border-b border-soft last:border-b-0">
            <button type="button" onClick={() => setOpen(win.id)} className="min-h-14 w-full py-3 text-left">
              <span className="line-clamp-3 whitespace-pre-wrap break-words font-his">{win.note}</span>
              <span className="text-[15px] text-muted">{dateLabel(win.local_date)}</span>
            </button>
          </li>
        ))}
      </ul>
      <Dialog page open={open === "new" || !!entry} onClose={close} title="Win">
        <NoteForm key={open} table="wins" entry={entry} onDone={close} />
      </Dialog>
    </>
  );
}

/** The days with something on them, the newest first. */
function usePastDays(today: LocalDate): LocalDate[] {
  const checks = useRecords("mood_checks");
  const goodThings = useRecords("good_things");
  return [...new Set([...checks, ...goodThings].map((e) => e.local_date))].filter((d) => d < today).sort().reverse();
}

function PastDays({ today }: { today: LocalDate }) {
  const days = usePastDays(today);
  const [open, setOpen] = useState<LocalDate | null>(null);
  const [shown, setShown] = useState(14);
  return (
    <>
      <ul>
        {days.slice(0, shown).map((day) => (
          <li key={day} className="border-b border-soft last:border-b-0">
            <button
              type="button"
              aria-expanded={open === day}
              onClick={() => setOpen(open === day ? null : day)}
              className="min-h-14 w-full text-left font-semibold"
            >
              {pageDay(day, today)}
            </button>
            {open === day && (
              <div className="pb-3">
                <EntryList date={day} title={pageDay(day, today)} titled={false} />
              </div>
            )}
          </li>
        ))}
      </ul>
      {days.length > shown && (
        <button type="button" onClick={() => setShown(shown + 14)} className={`mt-2 ${aside}`}>
          Show earlier days
        </button>
      )}
    </>
  );
}
