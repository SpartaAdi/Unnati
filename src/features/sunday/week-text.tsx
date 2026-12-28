"use client";

import { usable } from "@/lib/coach/tally";
import { rowOf } from "@/lib/coach/week";
import { useRecords } from "@/lib/data-provider";
import type { LocalDate } from "@/lib/day";
import { shortDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";

type Profile = RecordOf<"profiles">;

/** What a week added up to, while everything it was made from is still there. */
function useWeekText(): (profile: Profile | undefined) => { noticed?: string; worked?: string } | null {
  const checks = useRecords("mood_checks");
  const talk = useRecords("talk");
  return (profile) => {
    const week = profile?.week;
    return week?.read && (week.noticed || week.worked) && usable({ read: week.read }, checks, talk) ? week : null;
  };
}

export function WeekText({ sunday }: { sunday: LocalDate }) {
  const said = useWeekText()(rowOf(useRecords("profiles"), sunday));
  if (!said) return null;
  return (
    <div>
      {said.noticed && <p className="break-words">{said.noticed}</p>}
      {said.worked && (
        <>
          <h3 className="mt-5 text-xl font-semibold">What helped</h3>
          <p className="mt-1 break-words">{said.worked}</p>
        </>
      )}
    </div>
  );
}

/** His Sundays so far, the newest first. */
export function useWeeks(): Profile[] {
  const textOf = useWeekText();
  return useRecords("profiles")
    .filter((p) => textOf(p))
    .sort((a, b) => b.local_date.localeCompare(a.local_date));
}

export function MyWeeks() {
  return (
    <ul>
      {useWeeks().map(({ id, local_date, week }) => (
        <li key={id} className="border-b border-soft py-4 first:pt-0 last:border-b-0">
          <h3 className="text-[15px] text-muted">{`Week to ${shortDate(local_date)}`}</h3>
          {week?.noticed && <p className="mt-1 break-words">{week.noticed}</p>}
          {week?.worked && <p className="mt-2 break-words text-muted">{`What helped: ${week.worked}`}</p>}
        </li>
      ))}
    </ul>
  );
}
