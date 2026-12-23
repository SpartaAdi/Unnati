"use client";

import { useId, useState } from "react";
import { Page } from "@/components/shell/page";
import { Dialog } from "@/components/ui/dialog";
import { EntryList } from "@/features/entries/entry-list";
import { NoteForm } from "@/features/notes/note-form";
import { PLAYBOOK, STEPS } from "@/lib/coach/playbook";
import { carried, topPatterns, whatHelps, whereText, WINDOW } from "@/lib/coach/tally";
import { useRecords, useSettings } from "@/lib/data-provider";
import { dateLabel, type LocalDate, localDate } from "@/lib/day";
import { useNow } from "@/lib/use-now";
import { SprintCard } from "./sprint-card";
import { YourWeek } from "./your-week";

export function GrowthScreen() {
  const now = useNow();
  const { timeZone } = useSettings();
  const today = now && localDate(now, timeZone);
  return (
    <Page title="Growth">
      {today && (
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
          <div className="flex min-w-0 flex-col gap-10">
            <YourWeek today={today} />
            <SprintCard today={today} />
            <Wins />
          </div>
          <div className="flex min-w-0 flex-col gap-10">
            <Numbers today={today} />
            <PastDays today={today} />
          </div>
        </div>
      )}
    </Page>
  );
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <div className="flex min-h-11 items-center justify-between gap-4">
        <h2 id={id} className="text-xl font-semibold">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const times = (n: number) => (n === 1 ? "Once" : `${n} times`);

/** "40 minutes", "5 hours", "3 days". */
function long(hours: number): string {
  const [n, unit] =
    hours < 1 ? [Math.max(1, Math.round(hours * 60)), "minute"] : hours < 48 ? [Math.round(hours), "hour"] : [Math.round(hours / 24), "day"];
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}

/** Counts from his own entries. A section appears once it has something to say. */
function Numbers({ today }: { today: LocalDate }) {
  const checks = useRecords("mood_checks");
  const situations = useRecords("situations");
  const coming = topPatterns(checks, today).slice(0, 3);
  const helps = whatHelps(checks).slice(0, 3);
  const letGo = carried(situations, today);
  return (
    <>
      {letGo && (
        <Section title="How long it stays with me">
          <p className="mt-1 text-4xl font-bold">{long(letGo.hours)}</p>
          <p className="mt-2 text-muted">
            {letGo.before === null
              ? "From the moment I write it down until I close it."
              : `It was ${long(letGo.before)} in the two weeks before.`}
          </p>
        </Section>
      )}
      {coming.length > 0 && (
        <Section title="What keeps coming up">
          <ul>
            {coming.map(({ pattern, count, handled, place }) => (
              <li key={pattern} className="border-b border-soft py-3">
                <span className="block font-semibold">{PLAYBOOK[pattern].name}</span>
                <span className="text-muted">
                  {[
                    `${times(count)}${whereText(count, place)}`,
                    handled > 0 && `Handled ${handled === 1 ? "once" : `${handled} times`}`,
                  ]
                    .filter(Boolean)
                    .join(". ")}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[15px] text-muted">{`Last ${WINDOW} days`}</p>
        </Section>
      )}
      {helps.length > 0 && (
        <Section title="What helps me">
          <ul>
            {helps.map(({ step, helped, tried }) => (
              <li key={step} className="border-b border-soft py-3">
                <span className="block font-semibold">{STEPS[step].name}</span>
                <span className="text-muted">{`Lighter ${helped} of ${tried} ${tried === 1 ? "time" : "times"}`}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}

const more = "min-h-11 font-semibold text-muted";

function Wins() {
  const wins = [...useRecords("wins")].reverse();
  const [open, setOpen] = useState<"new" | string | null>(null);
  const [all, setAll] = useState(false);
  const entry = wins.find((w) => w.id === open);
  const close = () => setOpen(null);
  return (
    <Section
      title="Wins"
      action={
        <button type="button" onClick={() => setOpen("new")} className={`-mr-2 px-2 ${more}`}>
          Add
        </button>
      }
    >
      <p className="text-muted">Same situation, new behaviour.</p>
      <ul>
        {wins.slice(0, all ? undefined : 5).map((win) => (
          <li key={win.id} className="border-b border-soft">
            <button type="button" onClick={() => setOpen(win.id)} className="min-h-14 w-full py-3 text-left">
              <span className="line-clamp-3 whitespace-pre-wrap break-words">{win.note}</span>
              <span className="text-[15px] text-muted">{dateLabel(win.local_date)}</span>
            </button>
          </li>
        ))}
      </ul>
      {!all && wins.length > 5 && (
        <button type="button" onClick={() => setAll(true)} className={`mt-2 ${more}`}>{`Show all ${wins.length}`}</button>
      )}
      <Dialog page open={open === "new" || !!entry} onClose={close} title="Win">
        <NoteForm key={open} table="wins" entry={entry} onDone={close} />
      </Dialog>
    </Section>
  );
}

function PastDays({ today }: { today: LocalDate }) {
  const checks = useRecords("mood_checks");
  const goodThings = useRecords("good_things");
  const [open, setOpen] = useState<LocalDate | null>(null);
  const [shown, setShown] = useState(7);
  const days = [...new Set([...checks, ...goodThings].map((e) => e.local_date))].filter((d) => d < today).sort().reverse();
  if (!days.length) return null;
  return (
    <Section title="Past days">
      <ul>
        {days.slice(0, shown).map((day) => (
          <li key={day} className="border-b border-soft">
            <button
              type="button"
              aria-expanded={open === day}
              onClick={() => setOpen(open === day ? null : day)}
              className="min-h-14 w-full text-left font-semibold"
            >
              {dateLabel(day)}
            </button>
            {open === day && (
              <div className="pb-3">
                <EntryList date={day} title={dateLabel(day)} titled={false} />
              </div>
            )}
          </li>
        ))}
      </ul>
      {days.length > shown && (
        <button type="button" onClick={() => setShown(shown + 14)} className={`mt-2 ${more}`}>
          Show earlier days
        </button>
      )}
    </Section>
  );
}
