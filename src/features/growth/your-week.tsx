"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { useAi } from "@/features/coach/coach-provider";
import { useReplies } from "@/features/coach/replies";
import { useAskDays } from "@/features/coach/use-ask-days";
import { scoringDue } from "@/lib/coach/areas";
import type { WeekAnswer } from "@/lib/coach/asks";
import { asDrives, merged, usable } from "@/lib/coach/drives";
import { type Made, weekAsk } from "@/lib/coach/material";
import { mayAskWeek } from "@/lib/coach/meter";
import { PLAYBOOK } from "@/lib/coach/playbook";
import { daySummary } from "@/lib/coach/tally";
import { betterTime, rowOf, weekOf } from "@/lib/coach/week";
import { usePutDay, useRecords, useSession, useSettings, useStore } from "@/lib/data-provider";
import { addDays, clockLabel, type LocalDate } from "@/lib/day";
import type { ContentOf } from "@/lib/records";
import { toClock } from "@/lib/reminders/slots";
import { useNow } from "@/lib/use-now";
import { Scoring } from "./areas";
import { useWeek } from "./use-week";

const MOST_PLANS = 3;
/** After "Leave it" the same question stays away this long. */
const QUIET_DAYS = 28;
const HOUR_MS = 3_600_000;
type Week = NonNullable<ContentOf<"profiles">["week"]>;

/** The top of Growth, from Sunday evening on. The AI's part comes by itself, or not at all. */
export function YourWeek({ today }: { today: LocalDate }) {
  const sunday = useWeek();
  return sunday && <Review key={sunday} sunday={sunday} today={today} />;
}

function Review({ sunday, today }: { sunday: LocalDate; today: LocalDate }) {
  const checks = useRecords("mood_checks");
  const profiles = useRecords("profiles");
  const { timeZone, times, change: changeSettings } = useSettings();
  const sprint = useRecords("sprints").findLast((s) => s.status === "active");
  const saveWeek = useSaveWeek(sunday);
  const [scoring, setScoring] = useState(false);
  useAskWeek(sunday);
  const week = rowOf(profiles, sunday)?.week;
  const said = week?.read && usable({ read: week.read }, checks, profiles) ? week : null;
  const use = useChange(said?.change ?? null);
  const left = profiles.some((p) => p.week?.moved === false && p.local_date > addDays(today, -QUIET_DAYS));
  const better = left || week?.moved !== undefined ? null : betterTime(checks, times, today, timeZone);
  return (
    <section aria-labelledby="your-week" data-card className="rounded-[28px] bg-soft p-6 lg:p-8">
      <h2 id="your-week" className="text-2xl font-semibold leading-tight">
        Your week
      </h2>
      <p className="mt-2 text-muted">{daySummary(weekOf(sunday, checks))}</p>
      {said?.noticed && <p className="mt-4 break-words">{said.noticed}</p>}
      {said?.worked && (
        <Part title="What helped">
          <p className="break-words">{said.worked}</p>
        </Part>
      )}
      {said?.change && (use || said.used) && (
        <Part title={`One change for "${PLAYBOOK[said.change.pattern].name}"`}>
          <p className="break-words">{said.change.how}</p>
          {said.used || !use ? (
            <p className="mt-2 text-muted">In my plan now</p>
          ) : (
            <Button
              className="mt-4"
              onClick={async () => {
                await use();
                await saveWeek({ used: true });
              }}
            >
              Use this
            </Button>
          )}
        </Part>
      )}
      {better && (
        <Part title="A better time">
          <p>
            {`Hard moments often come around ${clockLabel(better.around)}. Move the ${clockLabel(times[better.slot])} reminder to ${clockLabel(better.to)}?`}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button
              onClick={async () => {
                await changeSettings({ slot_times: times.with(better.slot, better.to).map(toClock) });
                await saveWeek({ moved: true });
              }}
            >
              Move it
            </Button>
            <Button variant="quiet" onClick={() => saveWeek({ moved: false })}>
              Leave it
            </Button>
          </div>
        </Part>
      )}
      {scoringDue(profiles, { sunday, today, sprint }) && (
        <Button variant="quiet" className="mt-6" onClick={() => setScoring(true)}>
          Score the four areas
        </Button>
      )}
      {scoring && <Scoring onDone={() => setScoring(false)} />}
    </section>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-5">
      <h3 className="font-semibold">{title}</h3>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function useSaveWeek(sunday: LocalDate) {
  const { all } = useStore();
  const putDay = usePutDay();
  return async (fields: Partial<Week>) => {
    await putDay("profiles", sunday, { week: { ...rowOf(all("profiles"), sunday)?.week, ...fields } });
  };
}

/** Once for both devices: it syncs first, and asks only while nobody has an answer. */
function useAskWeek(sunday: LocalDate) {
  const { all } = useStore();
  const putDay = usePutDay();
  const { sync } = useSession();
  const { on } = useAi();
  const now = useNow();
  const askDays = useAskDays();
  const save = useSaveWeek(sunday);
  const { danger } = useReplies();
  const answered = () => !!rowOf(all("profiles"), sunday)?.week?.read;
  /** What the AI read, as he wrote it: the entries first, then his answers. */
  const textsOf = ({ ask: { lines }, read }: Made<"week">) => ({
    line: read.slice(0, lines.length).map((id) => ({ id, text: all("mood_checks").find((c) => c.id === id)?.note ?? "" })),
    answer: read.slice(lines.length).map((id) => ({ id, text: all("profiles").find((p) => p.id === id)?.interview?.at(-1)?.answer ?? "" })),
  });
  const ask = useEffectEvent(async () => {
    if (answered() || !mayAskWeek(sunday)) return;
    const got = await askDays<"week">((from) => (answered() ? null : weekAsk(from, sunday))).catch(() => null);
    if (!got || answered()) return;
    if ("danger" in got.answer) {
      // It read a month of texts, and can't say which one it meant. So nothing of his is moved, and help opens.
      await save({ read: [] });
      return danger();
    }
    const texts = textsOf(got.made);
    const { drives, ...week } = got.answer;
    const had = rowOf(all("profiles"), sunday);
    await putDay("profiles", sunday, {
      week: { ...had?.week, ...week, read: got.made.read },
      beliefs: merged(had?.beliefs ?? [], asDrives(drives, texts)),
    });
  });
  const ready = on && sync === "synced";
  const hour = now && Math.floor(now.getTime() / HOUR_MS);
  useEffect(() => {
    if (ready && hour !== null) void ask();
  }, [ready, hour]);
}

/** Puts the AI's new line into the plan. Null when there is no plan, no room, or nothing new. */
function useChange(change: WeekAnswer["change"]): (() => Promise<void>) | null {
  const { put } = useStore();
  const sprint = useRecords("sprints").findLast((s) => s.status === "active");
  if (!change || !sprint) return null;
  const { pattern, how } = change;
  const plans = sprint.feeling_shifts ?? [];
  const beliefs = sprint.belief_shifts ?? [];
  const has = plans.some((p) => p.from === pattern);
  if (!has && plans.length >= MOST_PLANS) return null;
  const { shift, belief } = PLAYBOOK[pattern];
  return async () => {
    await put("sprints", {
      id: sprint.id,
      // The plan and the belief of a pattern stand at the same place in both lists.
      ...(has
        ? { feeling_shifts: plans.map((p) => (p.from === pattern ? { ...p, how } : p)) }
        : {
            feeling_shifts: [...plans, { from: pattern, to: shift.to, how }],
            belief_shifts: [...plans.map((_, i) => beliefs[i] ?? { from: "", to: "" }), { from: belief.from, to: belief.to }],
          }),
    });
  };
}
