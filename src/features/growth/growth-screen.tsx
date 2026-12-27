"use client";

import { useState } from "react";
import { Page } from "@/components/shell/page";
import { Dialog } from "@/components/ui/dialog";
import { EntryList } from "@/features/entries/entry-list";
import { NoteForm } from "@/features/notes/note-form";
import { ACTIVITIES, whatLifts } from "@/lib/coach/activities";
import { pageDay } from "@/lib/coach/journal";
import { PLAYBOOK, STEPS } from "@/lib/coach/playbook";
import { chance, topPatterns, whatHelps, whereText, WINDOW } from "@/lib/coach/tally";
import { useRecords, useSettings } from "@/lib/data-provider";
import { dateLabel, type LocalDate, localDate } from "@/lib/day";
import { useNow } from "@/lib/use-now";
import { FourAreas } from "./areas";
import { Changing } from "./changing";
import { Drives } from "./drives";
import { EqScore } from "./eq-score";
import { Fears } from "./fears";
import { HardTimesGrid } from "./hard-times";
import { MyProfile } from "./profile";
import { Section } from "./section";
import { SprintCard } from "./sprint-card";
import { times } from "./words";
import { YourWeek } from "./your-week";

export function GrowthScreen() {
  const now = useNow();
  const { timeZone } = useSettings();
  const today = now && localDate(now, timeZone);
  return (
    <Page tab="growth">
      {today && (
        <div className="grid gap-9 lg:grid-cols-2 lg:gap-16">
          <div className="parts min-w-0">
            <YourWeek today={today} />
            <MyProfile />
            <SprintCard today={today} />
            <Changing today={today} />
            <FourAreas today={today} />
            <Drives />
            <Fears />
            <Wins />
          </div>
          <div className="parts min-w-0 max-lg:border-t max-lg:border-line max-lg:pt-9">
            <EqScore />
            <Numbers today={today} />
            <HardTimesGrid today={today} />
            <PastDays today={today} />
          </div>
        </div>
      )}
    </Page>
  );
}

/** Counts from his own entries. A section appears once it has something to say. */
function Numbers({ today }: { today: LocalDate }) {
  const checks = useRecords("mood_checks");
  // In the order of the numbers that stand there. What weighs most right now is in "How I'm changing".
  const coming = topPatterns(checks, today)
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);
  /** The thirty seconds and the activities, by what made it lighter. */
  const helps = [
    ...whatHelps(checks).map(({ step, ...n }) => ({ name: STEPS[step].name, ...n })),
    ...whatLifts(useRecords("activities")).map(({ activity, ...n }) => ({ name: ACTIVITIES[activity].name, ...n })),
  ]
    .sort((a, b) => chance(b.helped, b.tried) - chance(a.helped, a.tried))
    .slice(0, 5);
  return (
    <>
      {coming.length > 0 && (
        <Section title="What keeps coming up">
          <ul>
            {coming.map(({ pattern, count, handled, place }) => (
              <li key={pattern} className="border-b border-soft py-3 last:border-b-0">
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
            {helps.map(({ name, helped, tried }) => (
              <li key={name} className="border-b border-soft py-3 last:border-b-0">
                <span className="block font-semibold">{name}</span>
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
          <li key={win.id} className="border-b border-soft last:border-b-0">
            <button type="button" onClick={() => setOpen(win.id)} className="min-h-14 w-full py-3 text-left">
              <span className="line-clamp-3 whitespace-pre-wrap break-words font-his">{win.note}</span>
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
        <button type="button" onClick={() => setShown(shown + 14)} className={`mt-2 ${more}`}>
          Show earlier days
        </button>
      )}
    </Section>
  );
}
