"use client";

import { useState } from "react";
import { Skyline } from "@/components/skyline";
import { useTab } from "@/components/shell/tab-context";
import { Button } from "@/components/ui/button";
import { SideButtons } from "@/components/ui/side-buttons";
import { EntryList } from "@/features/entries/entry-list";
import { useWrite } from "@/features/write/write-provider";
import { coachingPaused } from "@/lib/coach/safety";
import { useRecords, useSettings } from "@/lib/data-provider";
import { addDays, dayAndHour, eveningDate, hourLabel, type LocalDate, localDate, localMinutes } from "@/lib/day";
import type { Mark } from "@/lib/ridge";
import { CHECK_TIMES, todayPlan } from "@/lib/today-plan";
import { useNow } from "@/lib/use-now";
import { EveningDialog } from "./evening";
import { Focus, MorningCard } from "./morning";
import { OpenList } from "./open-list";
import { useCard, useCardDone } from "./use-card";

const CARD = "rounded-[28px] border border-ink/10 p-6";

/** "How has it been since 10?" */
function question(minutes: number) {
  const last = CHECK_TIMES.findLast((t) => t <= minutes) ?? CHECK_TIMES[0];
  const before = CHECK_TIMES[CHECK_TIMES.indexOf(last) - 1];
  return before === undefined ? "How is it going so far?" : `How has it been since ${hourLabel(before).split(" ")[0]}?`;
}

function CheckCard({ minutes }: { minutes: number }) {
  const { open } = useWrite();
  return (
    <section aria-labelledby="check-card" className={CARD}>
      <h2 id="check-card" className="text-2xl font-semibold leading-tight">
        {question(minutes)}
      </h2>
      <div className="mt-5">
        <SideButtons onPick={(side) => open({ kind: "feel", side })} />
      </div>
    </section>
  );
}

function EveningCard({ onStart }: { onStart(): void }) {
  return (
    <section aria-labelledby="evening-card" className={CARD}>
      <h2 id="evening-card" className="text-2xl font-semibold leading-tight">
        Close the day
      </h2>
      <p className="mt-2 text-muted">Two minutes: today, one good thing, and tomorrow.</p>
      <Button className="mt-5" onClick={onStart}>
        Start
      </Button>
    </section>
  );
}

export function TodayScreen() {
  const now = useNow();
  const { timeZone } = useSettings();
  const checks = useRecords("mood_checks");
  const today = now && localDate(now, timeZone);

  const marks = (day: string): Mark[] =>
    checks
      .filter((c) => c.local_date === day && c.side)
      .map((c) => ({ minute: localMinutes(new Date(c.created_at), timeZone), side: c.side! }));

  return (
    <>
      <Skyline days={today ? [0, 1, 2].map((back) => marks(addDays(today, -back))) : []}>
        <h1 className="min-h-[1.25em] px-6 pt-[calc(env(safe-area-inset-top)+40px)] text-[34px] font-bold leading-tight lg:px-14 lg:pt-12 lg:text-5xl">
          {now && dayAndHour(now, timeZone)}
        </h1>
      </Skyline>
      {now && today && <Day now={now} today={today} />}
    </>
  );
}

/** Offered once he has written something, and never again once he has a plan. */
function OfferPlan() {
  const { go } = useTab();
  const sprints = useRecords("sprints");
  const checks = useRecords("mood_checks");
  if (sprints.length || !checks.length) return null;
  return (
    <button type="button" onClick={() => go("growth")} className="min-h-11 self-start text-left font-semibold text-muted">
      Set up my 30 days, in one minute
    </button>
  );
}

/** One card at a time, then what is still open, then what he wrote. */
function Day({ now, today }: { now: Date; today: LocalDate }) {
  const { timeZone } = useSettings();
  const checks = useRecords("mood_checks");
  const evenings = useRecords("evenings");
  const { worthShowing } = useCard(today);
  const [cardDone, finishCard] = useCardDone(today);
  const evening = eveningDate(now, timeZone);
  const [closing, setClosing] = useState<LocalDate | null>(null);
  const { open, next } = todayPlan({
    now,
    timeZone,
    hasCard: worthShowing,
    cardDone,
    checks: checks.filter((c) => c.local_date === today).map((c) => c.created_at),
    eveningDone: evenings.some((e) => e.local_date === evening),
  });
  const night = !next;
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-6 lg:grid-cols-[65fr_35fr] lg:gap-14 lg:px-14 lg:pt-6">
      <div className="flex min-w-0 flex-col gap-8">
        {open === "morning" && <MorningCard date={today} onDone={finishCard} />}
        {open === "check" && <CheckCard minutes={localMinutes(now, timeZone)} />}
        {open === "evening" && <EveningCard onStart={() => setClosing(evening)} />}
        {!open && <p className="text-muted">{night ? "Day closed. Rest well." : `Next check-in at ${next}`}</p>}
        {open !== "morning" && !night && worthShowing && <Focus date={today} />}
        <OpenList now={now} today={today} quiet={coachingPaused(now, timeZone, checks)} />
        <OfferPlan />
      </div>
      <div className="min-w-0">
        <EntryList date={today} title="Today so far" />
      </div>
      <EveningDialog open={!!closing} date={closing ?? evening} onClose={() => setClosing(null)} />
    </div>
  );
}
