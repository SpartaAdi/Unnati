"use client";

import { useEffect, useRef, useState } from "react";
import { PlusChip } from "@/components/ui/chips";
import { LongText } from "@/components/ui/long-text";
import { FEELING_ROOM, feelings, named } from "@/lib/coach/feelings";
import type { Side } from "@/lib/coach/playbook";
import { useRecords } from "@/lib/data-provider";

/** The feelings to pick from. `now` is the one the entry has, which is always there. */
export function useFeelings(side: Side, now?: string | null): (readonly [string, string])[] {
  const checks = useRecords("mood_checks");
  // The order of when the page opened: nothing moves under his finger.
  const [list] = useState(() => ({ good: feelings("good", checks), tough: feelings("tough", checks) }));
  const words = list[side];
  return (now && !words.includes(now) ? [...words, now] : words).map((word) => [word, word] as const);
}

/** "+ Add your own" goes in the row of feelings, and its small box below it. */
export function AddFeeling({
  side,
  draftKey,
  onAdd,
  children,
}: {
  side: Side;
  draftKey: string;
  onAdd(feeling: string): Promise<void>;
  children(plus: React.ReactNode): React.ReactNode;
}) {
  const checks = useRecords("mood_checks");
  const [open, setOpen] = useState(false);
  const plus = useRef<HTMLButtonElement>(null);
  const below = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) below.current?.querySelector("textarea")?.focus();
  }, [open]);
  return (
    <div>
      {children(
        <PlusChip ref={plus} aria-expanded={open} onClick={() => setOpen(!open)}>
          + Add your own
        </PlusChip>,
      )}
      {open && (
        <div ref={below} className="mt-6">
          <LongText
            short
            draftKey={draftKey}
            label="Your own feeling"
            hint={`One or two words, like "${side === "good" ? "Proud" : "Left out"}".`}
            max={FEELING_ROOM}
            submitLabel="Add"
            onSubmit={async (text) => {
              const word = named(text, side, checks);
              if (word) await onAdd(word);
              setOpen(false);
              plus.current?.focus();
            }}
          />
        </div>
      )}
    </div>
  );
}
