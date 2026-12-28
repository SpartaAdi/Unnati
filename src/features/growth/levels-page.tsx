"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Picks } from "@/components/ui/chips";
import { PRESS } from "@/features/today/for-today";
import { aside } from "@/features/write/views";
import { ABILITIES, type Ability, ABILITY_KEYS, IN_FOCUS, type Level, levelText, MOST_ABILITIES } from "@/lib/coach/abilities";
import type { MonthAbility, MonthAnswer } from "@/lib/coach/asks";
import { type FirstLevels, ownAbility } from "@/lib/coach/sprint";
import { Ladder, Steps } from "./ladder";

export interface Standpoint {
  plan: MonthAnswer;
  levels: FirstLevels;
  focus: Ability[];
}

/** Which abilities are his, where he stands with each, and which two he works on for 30 days. */
export function LevelsPage({ plan, levels, focus, onChange, onNext, onBack }: Standpoint & { onChange(next: Standpoint): void; onNext(): void; onBack(): void }) {
  const mine = plan.abilities.map((a) => a.ability);
  const others = ABILITY_KEYS.filter((a) => !mine.includes(a));
  const missing = mine.find((a) => !levels[a]);
  const [adding, setAdding] = useState(false);
  const now = { plan, levels, focus };
  return (
    <>
      <p className="mb-6 text-muted">
        Pick the line that fits you today. It moves up when your own days show it, and it never goes down. Then choose two to work on.
      </p>
      <ul className="flex flex-col gap-4">
        {plan.abilities.map((one) => (
          <One
            key={one.ability}
            one={one}
            level={levels[one.ability] ?? null}
            inFocus={focus.includes(one.ability)}
            full={focus.length >= IN_FOCUS}
            onLevel={(level) => onChange({ ...now, levels: { ...levels, [one.ability]: level } })}
            onFocus={(on) => onChange({ ...now, focus: on ? [...focus, one.ability] : focus.filter((a) => a !== one.ability) })}
            onLeave={
              mine.length > 1
                ? () => {
                    const { [one.ability]: _, ...rest } = levels;
                    onChange({
                      plan: { ...plan, abilities: plan.abilities.filter((a) => a !== one) },
                      levels: rest,
                      focus: focus.filter((a) => a !== one.ability),
                    });
                  }
                : null
            }
          />
        ))}
      </ul>
      {mine.length < MOST_ABILITIES && others.length > 0 && (
        <div className="mt-5">
          {adding ? (
            <Picks<Ability>
              label="Add another"
              options={others.map((a) => [a, ABILITIES[a].name] as const)}
              onPick={(ability) => {
                setAdding(false);
                onChange({ ...now, plan: { ...plan, abilities: [...plan.abilities, ownAbility(ability)] } });
              }}
            />
          ) : (
            <button type="button" onClick={() => setAdding(true)} className={aside}>
              Add another
            </button>
          )}
        </div>
      )}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button disabled={!!missing || !focus.length} onClick={onNext}>
          Next
        </Button>
        <Button variant="quiet" onClick={onBack}>
          Back
        </Button>
        {(missing || !focus.length) && (
          <p role="status" className="w-full text-[15px] text-muted">
            {missing ? `First pick a line for "${ABILITIES[missing].name}".` : "First choose what you want to work on."}
          </p>
        )}
      </div>
    </>
  );
}

function One({
  one: { ability, why },
  level,
  inFocus,
  full,
  onLevel,
  onFocus,
  onLeave,
}: {
  one: MonthAbility;
  level: Level | null;
  inFocus: boolean;
  full: boolean;
  onLevel(level: Level): void;
  onFocus(on: boolean): void;
  onLeave: (() => void) | null;
}) {
  const { name, what } = ABILITIES[ability];
  const [changing, setChanging] = useState(false);
  const open = changing || level === null;
  return (
    <li aria-label={name} className="rounded-[20px] border border-ink/15 px-5 py-4">
      <div className="flex min-h-11 items-center justify-between gap-4">
        <h3 className="text-lg font-semibold leading-tight">{name}</h3>
        {!open && (
          <button type="button" onClick={() => setChanging(true)} className={`-mr-2 px-2 ${aside}`}>
            Change
          </button>
        )}
      </div>
      <p className="text-[15px] text-muted">{what}</p>
      {open ? (
        <div className="mt-3">
          <Ladder
            ability={ability}
            value={level}
            onPick={(picked) => {
              onLevel(picked);
              setChanging(false);
            }}
          />
        </div>
      ) : (
        <>
          <Steps level={level} className="mt-3 max-w-60" />
          <p className="mt-2">
            <span className="text-muted">{`Level ${level}: `}</span>
            <span className="font-semibold">{levelText(ability, level)}</span>
          </p>
          {why && <p className="mt-1 break-words text-[15px] text-muted">{why}</p>}
        </>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        <button type="button" aria-pressed={inFocus} disabled={!inFocus && full} onClick={() => onFocus(!inFocus)} className={`disabled:opacity-45 ${PRESS}`}>
          Work on this
        </button>
        {onLeave && (
          <button type="button" onClick={onLeave} className={aside}>
            Not for me
          </button>
        )}
      </div>
    </li>
  );
}
