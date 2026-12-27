"use client";

import type { Side } from "@/lib/coach/playbook";

const LABEL = { good: "Good", tough: "Tough" } as const;

/** A dot above or below the line, the way the day is drawn on Today. */
function Dot({ side }: { side: Side }) {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" fill="none">
      <path d="M1 11h20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity="0.45" />
      <circle cx="11" cy={side === "good" ? 5 : 17} r="4" className={side === "good" ? "fill-good" : "fill-tough"} />
    </svg>
  );
}

/** After Cmd+Return. Return again confirms, so the keyboard alone never decides how it felt. */
export const goToSide = (side: Side) => document.querySelector<HTMLButtonElement>(`dialog[open] [data-side=${side}]`)?.focus();

/** The two answers to "how does it feel?". Whatever saves an entry, one of these did it. */
export function SideButtons({
  onPick,
  disabled,
  pressed,
}: {
  onPick(side: Side): void;
  disabled?: boolean;
  pressed?: Side | null;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {(["good", "tough"] as const).map((side) => (
        <button
          key={side}
          type="button"
          data-side={side}
          disabled={disabled}
          aria-pressed={pressed === undefined ? undefined : pressed === side}
          onClick={() => onPick(side)}
          className="flex min-h-14 items-center justify-center gap-2.5 rounded-[28px] bg-soft px-5 text-lg font-semibold transition-transform active:scale-[0.98] disabled:opacity-45 aria-pressed:outline-2 aria-pressed:outline-action"
        >
          <Dot side={side} />
          {LABEL[side]}
        </button>
      ))}
    </div>
  );
}
