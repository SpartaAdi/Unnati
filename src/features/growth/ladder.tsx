"use client";

import { useId } from "react";
import { ABILITIES, type Ability, type Level, TOP } from "@/lib/coach/abilities";

/** The five lines of an ability. He picks the one that fits him today. */
export function Ladder({ ability, value, onPick }: { ability: Ability; value: Level | null; onPick(level: Level): void }) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{`${ABILITIES[ability].name}: which line fits you today?`}</legend>
      <div className="flex flex-col gap-2">
        {ABILITIES[ability].levels.map((line, i) => {
          const level = (i + 1) as Level;
          return (
            <label
              key={level}
              className="relative flex min-h-12 cursor-pointer items-center gap-3 rounded-[20px] border border-ink/15 px-4 py-2.5 leading-snug transition-transform active:scale-[0.99] has-checked:border-transparent has-checked:bg-action has-checked:text-on-action has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-good"
            >
              <input
                type="radio"
                name={name}
                checked={value === level}
                onChange={() => onPick(level)}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
              <span aria-hidden="true" className="w-3 shrink-0 text-center font-semibold tabular-nums">
                {level}
              </span>
              <span className="min-w-0">{line}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** How far he is, in five steps. The words next to it always say the same. */
export function Steps({ level, className = "" }: { level: Level; className?: string }) {
  return (
    <span aria-hidden="true" className={`flex gap-1 ${className}`}>
      {Array.from({ length: TOP }, (_, i) => (
        <span key={i} className={`h-2 flex-1 rounded-full ${i < level ? "bg-good" : "bg-soft"}`} />
      ))}
    </span>
  );
}
