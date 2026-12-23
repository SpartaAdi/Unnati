"use client";

import { useSettings } from "@/lib/data-provider";
import { type Eq, eq } from "@/lib/progress";
import { useEverything } from "@/lib/use-everything";
import { useNow } from "@/lib/use-now";

const WEEK_MS = 7 * 24 * 60 * 60_000;
const PARTS: [keyof Eq["parts"], string, string][] = [
  ["awareness", "Awareness", "How often I check in"],
  ["recovery", "Recovery", "How soon something hard is closed"],
  ["expression", "Expression", "How often I do what I chose to say or do"],
  ["reframing", "Reframing", "Wins in the same old situation"],
];

const change = (now: number, before: number) =>
  now === before ? "The same as a week ago" : `${Math.abs(now - before)} ${now > before ? "more" : "less"} than a week ago`;

/** From the fifth day on. A part with nothing to count is left out, not scored as nothing. */
export function EqScore() {
  const now = useNow();
  const { timeZone } = useSettings();
  const all = useEverything();
  const today = now && eq(all, timeZone, now);
  if (!today) return null;
  const before = eq(all, timeZone, new Date(now.getTime() - WEEK_MS));
  return (
    <section aria-labelledby="eq-score">
      <h2 id="eq-score" className="flex min-h-11 items-center text-xl font-semibold">
        EQ score
      </h2>
      <p className="mt-1 text-4xl font-bold tabular-nums">
        {today.score}
        <span className="ml-1.5 text-lg font-semibold text-muted">of 100</span>
      </p>
      {before && <p className="mt-1 text-muted">{change(today.score, before.score)}</p>}
      <dl className="mt-5 flex flex-col gap-4">
        {PARTS.map(([key, name, what]) => {
          const part = today.parts[key];
          return (
            part !== null && (
              <div key={key}>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="font-semibold">{name}</dt>
                  <dd className="text-[15px] text-muted tabular-nums">{`${part} of 25`}</dd>
                </div>
                <dd aria-hidden="true" className="mt-1.5 h-2 overflow-hidden rounded-full bg-soft">
                  <div className="h-full rounded-full bg-good" style={{ width: `${part * 4}%` }} />
                </dd>
                <dd className="mt-1 text-[15px] text-muted">{what}</dd>
              </div>
            )
          );
        })}
      </dl>
      <p className="mt-4 text-[15px] text-muted">Last 14 days. Counted from what I do here, it is not a test.</p>
    </section>
  );
}
