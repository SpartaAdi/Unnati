"use client";

import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

const CHOICES = [
  ["system", "Match device"],
  ["light", "Light"],
  ["dark", "Dark"],
] as const;
const never = () => () => {};

export function ThemeChoice() {
  const { theme, setTheme } = useTheme();
  const ready = useSyncExternalStore(never, () => true, () => false);
  return (
    <fieldset>
      <legend className="text-xl font-semibold">Appearance</legend>
      <div className="mt-3 flex flex-wrap gap-2.5">
        {CHOICES.map(([value, label]) => (
          <label
            key={value}
            className="relative flex min-h-11 cursor-pointer items-center rounded-3xl bg-soft px-5 font-semibold has-checked:bg-action has-checked:text-on-action has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-good"
          >
            <input
              type="radio"
              name="theme"
              value={value}
              checked={ready && theme === value}
              onChange={() => setTheme(value)}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
