"use client";

import { useRecords, useSettings } from "@/lib/data-provider";
import type { LocalDate } from "@/lib/day";
import { DAY_NAMES, hardTimes, PARTS } from "@/lib/progress";

/** The number in a cell stays easy to read up to this much colour, in light and dark. */
const MOST_COLOUR = 45;
const NAMES = { morning: "Morning", afternoon: "Afternoon", evening: "Evening", night: "Night" };

/** Which part of which weekday. The numbers say it, the colour only helps to find them. */
export function HardTimesGrid({ today }: { today: LocalDate }) {
  const { timeZone } = useSettings();
  const found = hardTimes(useRecords("mood_checks"), today, timeZone);
  if (!found) return null;
  const { cells, most, good, tough } = found;
  const top = Math.max(...PARTS.flatMap((part) => cells[part]));
  return (
    <section aria-labelledby="hard-times">
      <h2 id="hard-times" className="flex min-h-11 items-center text-xl font-semibold">
        When it gets hard
      </h2>
      <p>{most}</p>
      <table className="mt-3 w-full max-w-md table-fixed border-separate border-spacing-[3px]">
        <thead>
          <tr className="text-[15px] text-muted">
            <td className="w-20" />
            {DAY_NAMES.map((day) => (
              <th key={day} scope="col" className="font-normal">
                <span aria-hidden="true">{day[0]}</span>
                <span className="sr-only">{day}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PARTS.map((part) => (
            <tr key={part}>
              <th scope="row" className="text-left text-[15px] font-normal text-muted">
                {NAMES[part]}
              </th>
              {cells[part].map((n, i) => (
                <td
                  key={DAY_NAMES[i]}
                  className="h-9 rounded-lg bg-soft text-center font-semibold tabular-nums"
                  style={n ? { background: `color-mix(in srgb, var(--tough) ${Math.round(12 + (n / top) * (MOST_COLOUR - 12))}%, var(--soft))` } : undefined}
                >
                  {n || <span className="sr-only">0</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-[15px] text-muted">{`${good} good, ${tough} tough in 30 days`}</p>
    </section>
  );
}
