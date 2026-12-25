"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Chips } from "@/components/ui/chips";
import { Line } from "@/components/ui/line";
import { LongText } from "@/components/ui/long-text";
import { ACTIVITY_FITS, lineOf, type Todo, withMinutes } from "@/lib/coach/activities";
import type { PlanAnswer } from "@/lib/coach/asks";
import { type Pattern, PLAYBOOK } from "@/lib/coach/playbook";
import { type Practice, PRACTICE_KEYS, PRACTICES } from "@/lib/coach/practices";
import { PILLAR_KEYS, PILLARS } from "@/lib/coach/sprint";
import type { Pillar } from "@/lib/records";
import { useOnce } from "@/lib/use-once";

const small = "-mr-2 min-h-11 shrink-0 px-2 font-semibold text-muted";

/** One line of the plan, with Edit beside its name. */
function Part({
  name,
  open,
  onOpen,
  form,
  children,
}: {
  name: string;
  open: boolean;
  onOpen(): void;
  form: React.ReactNode;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id}>
      <div className="flex min-h-11 items-center justify-between gap-4">
        <h3 id={id} className="text-muted">
          {name}
        </h3>
        {!open && (
          <button type="button" onClick={onOpen} className={small}>
            Edit
          </button>
        )}
      </div>
      {open ? form : children}
    </div>
  );
}

/** The plan before it starts. Every line is his to change, and a belief that is not his can go. */
export function PlanPage({
  plan,
  onChange,
  onStart,
  onBack,
}: {
  plan: PlanAnswer;
  onChange(plan: PlanAnswer): void;
  onStart(plan: PlanAnswer): Promise<void>;
  onBack(): void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const start = useOnce(onStart);
  const { pillar, result, plans, practice, focus } = plan;

  const part = (key: string, name: string, text: string, label: string, save: (text: string) => PlanAnswer) => ({
    name,
    open: editing === key,
    onOpen: () => setEditing(key),
    form: (
      <LongText
        draftKey={`setup:${key}`}
        initialText={text}
        label={label}
        max={300}
        onSubmit={async (words) => {
          onChange(save(words));
          setEditing(null);
        }}
      />
    ),
  });
  const plansWith = (i: number, fields: Partial<PlanAnswer["plans"][number]>) =>
    plans.map((p, n) => (n === i ? { ...p, ...fields } : p));

  return (
    <div className="flex flex-col gap-6">
      <Chips<Pillar>
        label="One area for 30 days"
        options={PILLAR_KEYS.map((key) => [key, PILLARS[key].name] as const)}
        value={pillar}
        // A result from the app belongs to its area. His own, or Gemini's, stays.
        onPick={(to) => onChange({ ...plan, pillar: to, result: result === PILLARS[pillar].result ? PILLARS[to].result : result })}
      />
      <Part {...part("result", "In 30 days", result, "In 30 days", (text) => ({ ...plan, result: text }))}>
        <p className="break-words text-lg font-semibold">{result}</p>
      </Part>
      {plans.map((p, i) => (
        <Part
          key={p.pattern}
          {...part(`plan-${i}`, PLAYBOOK[p.pattern].name, p.how, "If it happens, then I…", (how) => ({
            ...plan,
            plans: plansWith(i, { how }),
          }))}
        >
          <p className="break-words">{p.how}</p>
          {p.belief && (
            <>
              <Belief from={p.belief} to={p.instead} />
              <button
                type="button"
                onClick={() => onChange({ ...plan, plans: plansWith(i, { belief: "", instead: "" }) })}
                className="min-h-11 font-semibold text-muted"
              >
                That&apos;s not me
              </button>
            </>
          )}
          {p.activity && (
            <PlanTodo
              pattern={p.pattern}
              todo={{ activity: p.activity, todo: p.todo ?? null }}
              onChange={(todo) => onChange({ ...plan, plans: plansWith(i, todo) })}
            />
          )}
        </Part>
      ))}
      <Part
        name="First practice"
        open={editing === "practice"}
        onOpen={() => setEditing("practice")}
        form={
          <Chips<Practice>
            label="Pick one"
            options={PRACTICE_KEYS.map((key) => [key, PRACTICES[key]] as const)}
            value={practice}
            onPick={(to) => {
              onChange({ ...plan, practice: to });
              setEditing(null);
            }}
          />
        }
      >
        <p>{PRACTICES[practice]}</p>
      </Part>
      <Part {...part("focus", "Your 1 focus", focus, "Your 1 focus", (text) => ({ ...plan, focus: text }))}>
        <p className="break-words">{focus}</p>
      </Part>
      {/* Not while a line is open, or its new words would be lost. */}
      {!editing && (
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => start(plan)}>Start my 30 days</Button>
          <Button variant="quiet" onClick={onBack}>
            Back
          </Button>
        </div>
      )}
    </div>
  );
}

/** What does him good on a day when it has happened, and the next one if this is not for him. */
function PlanTodo({ pattern, todo, onChange }: { pattern: Pattern; todo: Todo; onChange(todo: Todo): void }) {
  // The first one stays in the round, with its own sentence.
  const [round] = useState(() => [
    todo,
    ...ACTIVITY_FITS[pattern].filter((a) => a !== todo.activity).map((activity) => ({ activity, todo: null })),
  ]);
  const next = round[(round.findIndex((t) => t.activity === todo.activity) + 1) % round.length];
  return (
    <>
      <PlannedTodo todo={todo} />
      <button type="button" onClick={() => onChange(next)} className="min-h-11 font-semibold text-muted">
        Another one
      </button>
    </>
  );
}
export const PlannedTodo = ({ todo }: { todo: Todo }) => (
  <dl aria-live="polite" className="mt-2 text-[17px] leading-snug">
    <Line name="To feel better">{`${withMinutes(todo.activity)}. ${lineOf(todo)}`}</Line>
  </dl>
);

/** The thought that drives a pattern, and a truer one. */
export function Belief({ from, to }: { from: string; to: string }) {
  return (
    <dl className="mt-2 flex flex-col gap-1 text-[17px] leading-snug">
      <Line name="The thought">{from}</Line>
      <Line name="Truer">{to}</Line>
    </dl>
  );
}
