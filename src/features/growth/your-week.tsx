"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useGemini } from "@/features/coach/coach-provider";
import { useReplies } from "@/features/coach/replies";
import { useAskDays } from "@/features/coach/use-ask-days";
import { useCoach } from "@/features/write/use-coach";
import type { WeekAnswer } from "@/lib/coach/asks";
import { asDrives, merged, usable } from "@/lib/coach/drives";
import { type Made, weekAsk } from "@/lib/coach/material";
import { mayAskWeek } from "@/lib/coach/meter";
import { PLAYBOOK } from "@/lib/coach/playbook";
import { PILLAR_KEYS, type Scores } from "@/lib/coach/sprint";
import { daySummary } from "@/lib/coach/tally";
import { betterTime, newest, rowOf, weekOf } from "@/lib/coach/week";
import { usePutDay, useRecords, useSession, useSettings, useStore } from "@/lib/data-provider";
import { addDays, clockLabel, type LocalDate } from "@/lib/day";
import type { ContentOf } from "@/lib/records";
import { toClock } from "@/lib/reminders/slots";
import { useNow } from "@/lib/use-now";
import { MIDDLE, Sliders } from "./setup";
import { useWeek } from "./use-week";

const MOST_PLANS = 3;
/** After "Leave it" the same question stays away this long. */
const QUIET_DAYS = 28;
const HOUR_MS = 3_600_000;
type Week = NonNullable<ContentOf<"profiles">["week"]>;

/** The top of Growth, from Sunday evening on. Gemini's part comes by itself, or not at all. */
export function YourWeek({ today }: { today: LocalDate }) {
  const sunday = useWeek();
  return sunday && <Review key={sunday} sunday={sunday} today={today} />;
}

function Review({ sunday, today }: { sunday: LocalDate; today: LocalDate }) {
  const checks = useRecords("mood_checks");
  const profiles = useRecords("profiles");
  const { timeZone, times, change: changeSettings } = useSettings();
  const saveWeek = useSaveWeek(sunday);
  const [scoring, setScoring] = useState(false);
  useAskWeek(sunday);
  const week = rowOf(profiles, sunday)?.week;
  const said = week?.read && usable({ read: week.read }, checks, profiles) ? week : null;
  const use = useChange(said?.change ?? null);
  const left = profiles.some((p) => p.week?.moved === false && p.local_date > addDays(today, -QUIET_DAYS));
  const better = left || week?.moved !== undefined ? null : betterTime(checks, times, today, timeZone);
  const scored = profiles.some((p) => p.pillar_scores && p.local_date >= sunday);
  return (
    <section aria-labelledby="your-week" className="rounded-[28px] bg-soft p-6 lg:p-8">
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
      {!scored && (
        <button type="button" onClick={() => setScoring(true)} className="mt-4 min-h-11 font-semibold text-muted">
          Score the four areas
        </button>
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

/** The four sliders, as a row of their own: a weekly row can be older than the last setup. */
export function Scoring({ onDone }: { onDone(): void }) {
  const { put } = useStore();
  const profiles = useRecords("profiles");
  const [scores, setScores] = useState<Scores>(() => ({ ...MIDDLE, ...newest(profiles, "pillar_scores") }));
  return (
    <Dialog page open onClose={onDone} title="How is life now?">
      <Sliders
        scores={scores}
        action="Save"
        onChange={setScores}
        onNext={async () => {
          await put("profiles", { pillar_scores: Object.fromEntries(PILLAR_KEYS.map((p) => [p, scores[p]])) as Scores });
          onDone();
        }}
      />
    </Dialog>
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
  const { all, put } = useStore();
  const putDay = usePutDay();
  const { sync } = useSession();
  const { on } = useGemini();
  const now = useNow();
  const askDays = useAskDays();
  const save = useSaveWeek(sunday);
  const { keepDanger, forget } = useCoach();
  const { danger } = useReplies();
  const answered = () => !!rowOf(all("profiles"), sunday)?.week?.read;
  /** What Gemini read, as he wrote it: the entries first, then his answers. */
  const textsOf = ({ ask: { lines }, read }: Made<"week">) => ({
    line: read.slice(0, lines.length).map((id) => ({ id, text: all("mood_checks").find((c) => c.id === id)?.note ?? "" })),
    answer: read.slice(lines.length).map((id) => ({ id, text: all("profiles").find((p) => p.id === id)?.interview?.at(-1)?.answer ?? "" })),
  });
  /** As in the setup: his newest answer becomes a private entry, and help opens. */
  const help = async ([told]: { id: string; text: string }[]) => {
    const asked = told && all("profiles").find((p) => p.id === told.id)?.interview?.at(-1);
    if (asked) {
      await keepDanger(told.text);
      await put("profiles", { id: told.id, interview: [{ ...asked, answer: "" }] });
      await forget(told.id);
    }
    await save({ read: [] });
    danger();
  };
  const ask = useEffectEvent(async () => {
    if (answered() || !mayAskWeek(sunday)) return;
    const got = await askDays<"week">((from) => (answered() ? null : weekAsk(from, sunday))).catch(() => null);
    if (!got || answered()) return;
    const texts = textsOf(got.made);
    if ("danger" in got.answer) return help(texts.answer);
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

/** Puts Gemini's new line into the plan. Null when there is no plan, no room, or nothing new. */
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
