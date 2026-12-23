"use client";

import { Skyline } from "@/components/skyline";
import { SideButtons } from "@/components/ui/side-buttons";
import { EntryList } from "@/features/entries/entry-list";
import { useWrite } from "@/features/write/write-provider";
import { useRecords, useSettings } from "@/lib/data-provider";
import { addDays, dayAndHour, localDate, localMinutes } from "@/lib/day";
import type { Mark } from "@/lib/ridge";
import { CHECK_TIMES, todayPlan } from "@/lib/today-plan";
import { useNow } from "@/lib/use-now";
import { OpenList } from "./open-list";

const CARD = "rounded-[28px] border border-ink/10 p-6";

/** "How has it been since 10?" */
function question(minutes: number) {
  const last = CHECK_TIMES.findLast((t) => t <= minutes) ?? CHECK_TIMES[0];
  const before = CHECK_TIMES[CHECK_TIMES.indexOf(last) - 1];
  return before === undefined ? "How is it going so far?" : `How has it been since ${before / 60 > 12 ? before / 60 - 12 : before / 60}?`;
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

export function TodayScreen() {
  const now = useNow();
  const { timeZone } = useSettings();
  const checks = useRecords("mood_checks");
  const today = now && localDate(now, timeZone);

  const marks = (day: string): Mark[] =>
    checks
      .filter((c) => c.local_date === day && c.side)
      .map((c) => ({ minute: localMinutes(new Date(c.created_at), timeZone), side: c.side! }));
  const plan =
    now &&
    todayPlan({
      now,
      timeZone,
      hasCard: false,
      cardDone: false,
      checks: checks.filter((c) => c.local_date === today).map((c) => c.created_at),
      eveningDone: true,
    });

  return (
    <>
      <Skyline days={today ? [0, 1, 2].map((back) => marks(addDays(today, -back))) : []}>
        <h1 className="min-h-[1.25em] px-6 pt-[calc(env(safe-area-inset-top)+40px)] text-[34px] font-bold leading-tight lg:px-14 lg:pt-12 lg:text-5xl">
          {now && dayAndHour(now, timeZone)}
        </h1>
      </Skyline>
      {now && today && plan && (
        <div className="mx-auto grid max-w-6xl gap-10 px-6 pt-6 lg:grid-cols-[65fr_35fr] lg:gap-14 lg:px-14">
          <div className="flex min-w-0 flex-col gap-8">
            {plan.open === "check" && <CheckCard minutes={localMinutes(now, timeZone)} />}
            {!plan.open && plan.next && <p className="text-muted">{`Next check-in at ${plan.next}`}</p>}
            <OpenList now={now} today={today} />
          </div>
          <div className="min-w-0">
            <EntryList date={today} title="Today so far" />
          </div>
        </div>
      )}
    </>
  );
}
