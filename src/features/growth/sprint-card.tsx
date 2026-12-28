"use client";

import { useState } from "react";
import { Bar } from "@/components/ui/bar";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { LongText } from "@/components/ui/long-text";
import { useAi } from "@/features/coach/coach-provider";
import { isActivity } from "@/lib/coach/activities";
import { ABILITIES, isAbility } from "@/lib/coach/abilities";
import { isPattern, PLAYBOOK } from "@/lib/coach/playbook";
import { isTrait, TRAITS } from "@/lib/coach/traits";
import { sprintDay } from "@/lib/coach/sprint";
import { useRecords, useStore } from "@/lib/data-provider";
import type { LocalDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";
import { EarlierPlans, Graduation } from "./graduation";
import { Belief, PlannedTodo } from "./plan-page";
import { Setup } from "./setup";

const DAYS = 30;

export function SprintCard({ today }: { today: LocalDate }) {
  const sprint = useRecords("sprints").findLast((s) => s.status === "active");
  const [settingUp, setSettingUp] = useState(false);
  /** A day with a private entry: the plan stays, and nothing new is started. */
  const { paused } = useAi();
  const day = sprint?.starts_on ? sprintDay(sprint.starts_on, today) : null;
  return (
    <section aria-labelledby="sprint">
      <h2 id="sprint" className="text-xl font-semibold leading-tight">
        My 30 days
      </h2>
      {sprint && day !== null ? (
        <Running sprint={sprint} day={day} onNext={paused ? null : () => setSettingUp(true)} />
      ) : (
        <>
          <p className="mt-2 text-muted">A few minutes: how life is now, where you stand, and one plan from all you told me.</p>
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

/** Plans from before 28 December 2026 have a pattern where the ability stands now. */
const nameOf = (from: string) => (isPattern(from) ? PLAYBOOK[from].name : isAbility(from) ? ABILITIES[from].name : from);

function Running({ sprint, day, onNext }: { sprint: RecordOf<"sprints">; day: number; onNext: (() => void) | null }) {
  const { put } = useStore();
  const [editing, setEditing] = useState<number | null>(null);
  const plans = sprint.feeling_shifts ?? [];
  const beliefs = sprint.belief_shifts ?? [];
  const goals = (sprint.goals ?? []).filter(isTrait);
  const over = day > DAYS;
  return (
    <>
      <p className="mt-2 text-muted">{over ? "30 days done" : `Day ${Math.max(day, 1)} of ${DAYS}`}</p>
      <Bar share={Math.max(day, 1) / DAYS} className="mt-3" />
      <p className="mt-5 break-words text-lg font-semibold">{sprint.result}</p>
      {over && onNext && <Graduation sprint={sprint} onNext={onNext} />}
      <ul aria-label="My plans" className="mt-5 flex flex-col gap-5">
        {plans.map((plan, i) => (
          <li key={plan.from}>
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-muted">{nameOf(plan.from)}</h3>
              <button
                type="button"
                onClick={() => setEditing(i)}
                className="-mr-2 min-h-11 px-2 font-semibold text-muted"
              >
                Edit
              </button>
            </div>
            <p className="break-words font-semibold">{plan.how}</p>
            {beliefs[i]?.from && <Belief {...beliefs[i]} />}
            {isActivity(plan.activity) && <PlannedTodo todo={{ activity: plan.activity, todo: plan.todo ?? null }} />}
          </li>
        ))}
      </ul>
      {goals.length > 0 && <p className="mt-5 text-muted">{`As a person, a little more: ${goals.map((g) => TRAITS[g].name.toLowerCase()).join(" and ")}`}</p>}
      {!over && onNext && (
        <button type="button" onClick={onNext} className="mt-4 min-h-11 font-semibold text-muted">
          Start again
        </button>
      )}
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
