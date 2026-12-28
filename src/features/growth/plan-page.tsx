"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Chips } from "@/components/ui/chips";
import { Line } from "@/components/ui/line";
import { LongText } from "@/components/ui/long-text";
import { ACTIVITY_FITS, ACTIVITY_KEYS, lineOf, type Todo, withMinutes } from "@/lib/coach/activities";
import { PRESS } from "@/features/today/for-today";
import { ABILITIES, type Ability, levelText } from "@/lib/coach/abilities";
import type { MonthAbility, MonthAnswer } from "@/lib/coach/asks";
import type { Pattern } from "@/lib/coach/playbook";
import { type FirstLevels, PILLAR_KEYS, PILLARS } from "@/lib/coach/sprint";
import { MOST_GOALS, type Trait, TRAIT_KEYS, TRAITS } from "@/lib/coach/traits";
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
  levels,
  focus: work,
  goals,
  onChange,
  onGoals,
  onStart,
  onBack,
}: {
  plan: MonthAnswer;
  levels: FirstLevels;
  /** The two he works on. */
  focus: Ability[];
  goals: Trait[];
  onChange(plan: MonthAnswer): void;
  onGoals(goals: Trait[]): void;
  onStart(plan: MonthAnswer): Promise<void>;
  onBack(): void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const start = useOnce(onStart);
  const { pillar, result, abilities, focus, small: smaller } = plan;

  const part = (key: string, name: string, text: string, label: string, save: (text: string) => MonthAnswer) => ({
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
  const withOne = (ability: Ability, fields: Partial<MonthAbility>): MonthAnswer => ({
    ...plan,
    abilities: abilities.map((a) => (a.ability === ability ? { ...a, ...fields } : a)),
  });

  return (
    <div className="flex flex-col gap-6">
      <Chips<Pillar>
        label="One area for 30 days"
        options={PILLAR_KEYS.map((key) => [key, PILLARS[key].name] as const)}
        value={pillar}
        // A result from the app belongs to its area. His own, or the AI's, stays.
        onPick={(to) => onChange({ ...plan, pillar: to, result: result === PILLARS[pillar].result ? PILLARS[to].result : result })}
      />
      <Part {...part("result", "In 30 days", result, "In 30 days", (text) => ({ ...plan, result: text }))}>
        <p className="break-words text-lg font-semibold">{result}</p>
      </Part>
      {work.flatMap((ability) => {
        const a = abilities.find((one) => one.ability === ability);
        if (!a) return [];
        const level = levels[ability];
        return (
          <Part
            key={ability}
            {...part(`plan-${ability}`, ABILITIES[ability].name, a.how, "If it happens, then I…", (how) => withOne(ability, { how }))}
          >
            {level && <p className="text-[15px] text-muted">{`Now: ${levelText(ability, level)}`}</p>}
            <p className="mt-1 break-words font-semibold">{a.how}</p>
            {a.belief && (
              <>
                <Belief from={a.belief} to={a.instead} />
                <button type="button" onClick={() => onChange(withOne(ability, { belief: "", instead: "" }))} className="min-h-11 font-semibold text-muted">
                  That&apos;s not me
                </button>
              </>
            )}
            {a.activity && (
              <PlanTodo
                pattern={a.pattern}
                todo={{ activity: a.activity, todo: a.todo ?? null }}
                onChange={(todo) => onChange(withOne(ability, todo))}
              />
            )}
          </Part>
        );
      })}
      <div role="group" aria-labelledby="as-a-person">
        <h3 id="as-a-person" className="text-muted">
          As a person, a little more
        </h3>
        <div className="mt-3 flex flex-wrap gap-2.5">
          {TRAIT_KEYS.map((trait) => {
            const on = goals.includes(trait);
            return (
              <button
                key={trait}
                type="button"
                aria-pressed={on}
                disabled={!on && goals.length >= MOST_GOALS}
                onClick={() => onGoals(on ? goals.filter((g) => g !== trait) : [...goals, trait])}
                className={`disabled:opacity-45 ${PRESS}`}
              >
                {TRAITS[trait].name}
              </button>
            );
          })}
        </div>
      </div>
      <Part {...part("focus", "First, one thing", focus, "One thing to do", (text) => ({ ...plan, focus: text, small: null }))}>
        <p className="break-words font-semibold">{focus}</p>
        {smaller && <p className="mt-1 break-words text-[15px] text-muted">{`On a full day: ${smaller}`}</p>}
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
function PlanTodo({ pattern, todo, onChange }: { pattern: Pattern | null; todo: Todo; onChange(todo: Todo): void }) {
  // The first one stays in the round, with its own sentence.
  const [round] = useState(() => [
    todo,
    ...(pattern ? ACTIVITY_FITS[pattern] : ACTIVITY_KEYS).filter((a) => a !== todo.activity).map((activity) => ({ activity, todo: null })),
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
