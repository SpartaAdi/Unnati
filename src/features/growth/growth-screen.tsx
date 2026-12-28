"use client";

import { Page } from "@/components/shell/page";
import { useRecords, useSettings } from "@/lib/data-provider";
import { type LocalDate, localDate } from "@/lib/day";
import { backFaster } from "@/lib/coach/task";
import { useNow } from "@/lib/use-now";
import { MyLevels } from "./levels";
import { LookCloser } from "./look-closer";
import { MyProfile } from "./profile";
import { SprintCard } from "./sprint-card";

/** Whether he moves, who he is, and what he works on. Everything else is one tap away. */
export function GrowthScreen() {
  const now = useNow();
  const { timeZone } = useSettings();
  const today = now && localDate(now, timeZone);
  return (
    <Page tab="growth">
      {today && (
        <div className="grid gap-9 lg:grid-cols-2 lg:gap-16">
          <div className="parts min-w-0">
            <BackFaster today={today} />
            <MyLevels today={today} />
            <MyProfile today={today} />
          </div>
          <div className="parts min-w-0 max-lg:border-t max-lg:border-line max-lg:pt-9">
            <SprintCard today={today} />
            <LookCloser today={today} />
          </div>
        </div>
      )}
    </Page>
  );
}

/** Stopping happens to everyone. How fast he starts again is what changes, so it is shown only once he is back. */
function BackFaster({ today }: { today: LocalDate }) {
  const found = backFaster(useRecords("daily_cards"), today);
  if (!found) return null;
  return (
    <p className="text-2xl font-semibold leading-tight">
      {`After a stop you were back in ${found.days} days.`}
      {found.before !== null && found.before > found.days && <span className="mt-1 block text-lg font-normal text-muted">{`Before, it was ${found.before}.`}</span>}
    </p>
  );
}
