"use client";

import { useState } from "react";
import { Corner, UnderCover } from "@/components/shell/corner";
import { Skyline } from "@/components/skyline";
import { Button } from "@/components/ui/button";
import { SideButtons } from "@/components/ui/side-buttons";
import { EntryList } from "@/features/entries/entry-list";
import { TalkToSomeone } from "@/features/help/help-provider";
import { ReviewCard, useReviewCard } from "@/features/sunday/review-card";
import { useWrite } from "@/features/write/write-provider";
import { timed } from "@/lib/coach/journal";
import { coachingPaused } from "@/lib/coach/safety";
import { useCovered } from "@/lib/cover";
import { useRecords, useSettings } from "@/lib/data-provider";
import { addDays, dayAndHour, eveningDate, type LocalDate, localDate, localMinutes } from "@/lib/day";
import type { Mark } from "@/lib/ridge";
import { sinceQuestion } from "@/lib/reminders/slots";
import { todayPlan } from "@/lib/today-plan";
import { useNow } from "@/lib/use-now";
import { EveningDialog } from "./evening";
import { ForToday, MorningCard } from "./for-today";
import { ClaudeNotice } from "./notice";
import { OpenList } from "./open-list";
import { StartHere } from "./start-here";
import { useCard, useCardDone } from "./use-card";
import { useFreshCard } from "./use-fresh-card";
import { LevelLine, WelcomeBack } from "./lines";
import { TakeAMoment } from "./take-a-moment";

const CARD = "rounded-[28px] border border-ink/10 p-6";

function CheckCard({ now }: { now: Date }) {
  const { open } = useWrite();
  const { timeZone } = useSettings();
  const last = useRecords("mood_checks").reduce((latest, c) => Math.max(latest, Date.parse(c.created_at)), 0);
  return (
    <section aria-labelledby="check-card" className={CARD}>
      <h2 id="check-card" className="text-2xl font-semibold leading-tight">
        {/* The time stays on one line. */}
        {sinceQuestion(last ? new Date(last) : null, now, timeZone).replace(/ (?=[ap]m\b)/, "\u00a0")}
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
  const covered = useCovered();
  const today = now && localDate(now, timeZone);

  const marks = (day: string): Mark[] =>
    timed(checks)
      .filter((c) => c.local_date === day && c.side)
      .map((c) => ({ minute: localMinutes(new Date(c.created_at), timeZone), side: c.side! }));

  return (
    <>
      <Skyline covered={covered} days={today && !covered ? [0, 1, 2].map((back) => marks(addDays(today, -back))) : []}>
        <h1 className="min-h-[1.25em] px-6 pt-[calc(env(safe-area-inset-top)+40px)] text-[34px] font-semibold leading-tight lg:px-14 lg:pt-12 lg:text-5xl">
          {now && dayAndHour(now, timeZone)}
        </h1>
        <Corner tab="today" />
      </Skyline>
      <UnderCover className="mx-auto max-w-6xl px-6 lg:px-14 lg:pt-6">{now && today && <Day now={now} today={today} />}</UnderCover>
    </>
  );
}

/** One card at a time, then what is still open, then what he wrote. */
function Day({ now, today }: { now: Date; today: LocalDate }) {
  const { timeZone, times } = useSettings();
  const checks = useRecords("mood_checks");
  const evenings = useRecords("evenings");
  const { worthShowing } = useCard(today);
  const [cardDone, finishCard] = useCardDone(today);
  const evening = eveningDate(now, timeZone);
  const paused = coachingPaused(now, timeZone, checks);
  const [closing, setClosing] = useState<LocalDate | null>(null);
  const { open, next } = todayPlan({
    now,
    timeZone,
    times,
    hasCard: worthShowing && !paused,
    cardDone,
    // Whatever he wrote today, also a page about an earlier day: the reminders go by the same.
    checks: checks.map((c) => c.created_at).filter((at) => localDate(new Date(at), timeZone) === today),
    eveningDone: evenings.some((e) => e.local_date === evening),
  });
  const night = !next;
  const review = useReviewCard(now);
  const restful = night && open !== "evening";
  // From the first day until he closes it. After midnight the new day has not begun yet.
  const forToday = open !== "morning" && !restful && evening === today && !paused;
  const fresh = useFreshCard(today, evening === today && !night && !cardDone);
  return (
    <div className="grid gap-10 lg:grid-cols-[65fr_35fr] lg:gap-14">
      <div className="flex min-w-0 flex-col gap-8">
        {!paused && <WelcomeBack today={today} />}
        {/* First, so that Done is in reach without scrolling. */}
        {open === "morning" && <MorningCard key={today} date={today} fresh={fresh} onDone={finishCard} />}
        {/* High up, or he misses it on the iPhone. He closes it with one tap. */}
        {!paused && <ClaudeNotice today={today} />}
        {!paused && !restful && <StartHere today={today} />}
        {/* On Sunday evening it takes the place of closing the day, so there is one thing to do and not two. */}
        {open === "evening" &&
          (review?.sunday === evening && !paused ? (
            <ReviewCard {...review} onCloseDay={() => setClosing(evening)} />
          ) : (
            <EveningCard onStart={() => setClosing(evening)} />
          ))}
        {forToday && <ForToday date={today} />}
        {open === "check" && <CheckCard now={now} />}
        {/* On Monday and Tuesday evening it stands here too, also once the day is closed. */}
        {review && !paused && open !== "morning" && (!night || review.sunday !== evening) && <ReviewCard {...review} onCloseDay={null} />}
        {!open && <p className="text-muted">{night ? "Day closed. Rest well." : `Next check-in at ${next}`}</p>}
        <TakeAMoment date={evening} bare={paused} />
        {!paused && <LevelLine />}
        <OpenList now={now} today={today} quiet={paused} />
        {paused && <TalkToSomeone className="self-start text-left" />}
      </div>
      <div className="min-w-0">
        <EntryList date={today} title="Today so far" />
      </div>
      <EveningDialog open={!!closing} date={closing ?? evening} onClose={() => setClosing(null)} />
    </div>
  );
}
