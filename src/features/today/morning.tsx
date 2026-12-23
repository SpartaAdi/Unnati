"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { LongText } from "@/components/ui/long-text";
import type { LocalDate } from "@/lib/day";
import { useCard } from "./use-card";

/** Three things, read once: how to feel, what to remember, what to do. */
export function MorningCard({ date }: { date: LocalDate }) {
  const { card, save } = useCard(date);
  return (
    <section aria-labelledby="morning-card" className="rounded-[28px] border border-ink/10 px-6 py-5 lg:p-8">
      <h2 id="morning-card" className="text-2xl font-semibold leading-tight">
        Good morning
      </h2>
      <dl className="mt-4 flex flex-col gap-4 text-lg leading-snug lg:mt-6 lg:gap-6 [&_dt]:text-[15px] [&_dt]:text-muted">
        <div>
          <dt>Feel</dt>
          <dd className="font-semibold">{card.feel}</dd>
        </div>
        <div>
          <dt>Remember</dt>
          <dd className="break-words">{card.remember}</dd>
        </div>
        <div>
          <dt>Do</dt>
          <dd className="break-words font-semibold">{card.focus}</dd>
        </div>
      </dl>
      <p className="mt-4 text-muted lg:mt-6">{`If it gets ${card.watch_emotion.toLowerCase()}: ${card.watch_how}`}</p>
      {card.note && <p className="mt-4 break-words rounded-[20px] bg-soft px-5 py-4">{card.note}</p>}
      <Button className="mt-4 lg:mt-6" onClick={() => save({ done_at: new Date().toISOString() })}>
        Done
      </Button>
    </section>
  );
}

export function Focus({ date }: { date: LocalDate }) {
  const { card, save } = useCard(date);
  const [editing, setEditing] = useState(false);
  return (
    <section aria-labelledby="focus">
      <div className="flex items-center justify-between gap-4">
        <h2 id="focus" className="text-xl font-semibold">
          Today&apos;s 1 focus
        </h2>
        <button type="button" onClick={() => setEditing(true)} className="-mr-2 min-h-11 px-2 font-semibold text-muted">
          Edit
        </button>
      </div>
      <p className="mt-1 break-words text-lg">{card.focus}</p>
      <Dialog page open={editing} onClose={() => setEditing(false)} title="Today's 1 focus">
        <LongText
          draftKey="focus-today"
          initialText={card.focus}
          label="Your 1 focus"
          max={300}
          onSubmit={async (focus) => {
            await save({ focus });
            setEditing(false);
          }}
        />
      </Dialog>
    </section>
  );
}
