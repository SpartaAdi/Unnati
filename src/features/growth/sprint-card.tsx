"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { LongText } from "@/components/ui/long-text";
import { useGemini } from "@/features/coach/coach-provider";
import { isPattern, PLAYBOOK } from "@/lib/coach/playbook";
import { PILLAR_KEYS, PILLARS, sprintDay } from "@/lib/coach/sprint";
import { newest } from "@/lib/coach/week";
import { useRecords, useStore } from "@/lib/data-provider";
import type { LocalDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";
import { BorrowConfidence } from "./confidence";
import { EarlierPlans, Graduation } from "./graduation";
import { Belief } from "./plan-page";
import { Setup } from "./setup";

const DAYS = 30;

export function SprintCard({ today }: { today: LocalDate }) {
  const sprint = useRecords("sprints").findLast((s) => s.status === "active");
  const [settingUp, setSettingUp] = useState(false);
  /** A day with a private entry: the plan stays, and nothing new is started. */
  const { paused } = useGemini();
  const day = sprint?.starts_on ? sprintDay(sprint.starts_on, today) : null;
  return (
    <section aria-labelledby="sprint" className="rounded-[28px] border border-ink/10 p-6 lg:p-8">
      <h2 id="sprint" className="text-2xl font-semibold leading-tight">
        My 30 days
      </h2>
      {sprint && day !== null ? (
        <Running sprint={sprint} day={day} onNext={paused ? null : () => setSettingUp(true)} />
      ) : (
        <>
          <p className="mt-2 text-muted">Two minutes: how life is now, what stays with you, and one thing to change.</p>
          {!paused && (
            <Button className="mt-5" onClick={() => setSettingUp(true)}>
              Set up my 30 days
            </Button>
          )}
        </>
      )}
      <EarlierPlans />
      {settingUp && <Setup today={today} onDone={() => setSettingUp(false)} />}
    </section>
  );
}

function Running({ sprint, day, onNext }: { sprint: RecordOf<"sprints">; day: number; onNext: (() => void) | null }) {
  const { put } = useStore();
  const scores = newest(useRecords("profiles"), "pillar_scores");
  const [editing, setEditing] = useState<number | null>(null);
  const [borrowing, setBorrowing] = useState(false);
  const plans = sprint.feeling_shifts ?? [];
  const beliefs = sprint.belief_shifts ?? [];
  const over = day > DAYS;
  return (
    <>
      <p className="mt-2 text-muted">{over ? "30 days done" : `Day ${Math.max(day, 1)} of ${DAYS}`}</p>
      <div aria-hidden="true" className="mt-3 h-2 overflow-hidden rounded-full bg-soft">
        <div className="h-full rounded-full bg-good" style={{ width: `${(Math.min(Math.max(day, 1), DAYS) / DAYS) * 100}%` }} />
      </div>
      <p className="mt-5 break-words text-lg font-semibold">{sprint.result}</p>
      {over && onNext && <Graduation sprint={sprint} onNext={onNext} />}
      <ul aria-label="My plans" className="mt-5 flex flex-col gap-5">
        {plans.map((plan, i) => (
          <li key={plan.from}>
            <div className="flex items-center justify-between gap-4">
              <p className="text-muted">{isPattern(plan.from) ? PLAYBOOK[plan.from].name : plan.from}</p>
              <button
                type="button"
                onClick={() => setEditing(i)}
                className="-mr-2 min-h-11 px-2 font-semibold text-muted"
              >
                Edit
              </button>
            </div>
            <p className="break-words">{plan.how}</p>
            {beliefs[i]?.from && <Belief {...beliefs[i]} />}
          </li>
        ))}
      </ul>
      {scores && !over && (
        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-2 border-t border-soft pt-5 sm:grid-cols-4">
          {PILLAR_KEYS.map((key) => (
            <div key={key}>
              <dt className="text-[15px] text-muted">{PILLARS[key].name}</dt>
              <dd className="text-xl font-semibold tabular-nums">{scores[key]}</dd>
            </div>
          ))}
        </dl>
      )}
      {!over && onNext && (
        <div className="mt-4 flex flex-wrap items-center gap-x-6">
          {sprint.pillar && (
            <Button variant="quiet" onClick={() => setBorrowing(true)}>
              Borrow confidence
            </Button>
          )}
          <button type="button" onClick={onNext} className="min-h-11 font-semibold text-muted">
            Start again
          </button>
        </div>
      )}
      {borrowing && sprint.pillar && <BorrowConfidence pillar={sprint.pillar} onDone={() => setBorrowing(false)} />}
      <Dialog page open={editing !== null} onClose={() => setEditing(null)} title="My plan for next time">
        {editing !== null && plans[editing] && (
          <LongText
            draftKey={`plan-${sprint.id}-${editing}`}
            initialText={plans[editing].how}
            label="If it happens, then I…"
            max={300}
            onSubmit={async (how) => {
              await put("sprints", {
                id: sprint.id,
                feeling_shifts: plans.map((plan, i) => (i === editing ? { ...plan, how } : plan)),
              });
              setEditing(null);
            }}
          />
        )}
      </Dialog>
    </>
  );
}
