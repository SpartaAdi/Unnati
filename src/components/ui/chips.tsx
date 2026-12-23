"use client";

import { useId } from "react";
import { useOnce } from "@/lib/use-once";

const CHIP =
  "relative flex min-h-11 cursor-pointer items-center rounded-3xl bg-soft px-5 font-semibold transition-transform active:scale-[0.97]";

/** Each one does something at once, so these are buttons: arrow keys must not press them. */
export function Picks<T extends string>({
  label,
  options,
  onPick,
}: {
  label: string;
  options: readonly (readonly [T, string])[];
  onPick(value: T): unknown;
}) {
  const pick = useOnce(onPick);
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2.5">
      {options.map(([key, text]) => (
        <button key={key} type="button" onClick={() => pick(key)} className={CHIP}>
          {text}
        </button>
      ))}
    </div>
  );
}

/** One choice out of a few. */
export function Chips<T extends string>({
  label,
  options,
  value,
  onPick,
  labelClass = "font-semibold",
}: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T | null;
  onPick(value: T): void;
  labelClass?: string;
}) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className={labelClass}>{label}</legend>
      <div className="mt-3 flex flex-wrap gap-2.5">
        {options.map(([key, text]) => (
          <label
            key={key}
            className={`${CHIP} has-checked:bg-action has-checked:text-on-action has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-good`}
          >
            <input
              type="radio"
              name={name}
              value={key}
              checked={value === key}
              onChange={() => onPick(key)}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
