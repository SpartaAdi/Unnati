"use client";

import { useEffect, useState } from "react";
import { useTab } from "@/components/shell/tab-context";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Line } from "@/components/ui/line";
import { LongText } from "@/components/ui/long-text";
import { useWrite } from "@/features/write/write-provider";
import { ACTIVITIES, lineOf, withMinutes } from "@/lib/coach/activities";
import { PRACTICES } from "@/lib/coach/practices";
import type { LocalDate } from "@/lib/day";
import { useVisible } from "@/lib/use-visible";
import { useCard, useDidIt } from "./use-card";
import type { useFreshCard } from "./use-fresh-card";

/** "Drop your shoulders" becomes "drop your shoulders", but "I wait" stays. */
const lower = (text: string) => (/^\p{Lu}\p{Ll}/u.test(text) ? text[0].toLowerCase() + text.slice(1) : text);

/** A button that stays pressed. */
export const PRESS =
  "min-h-11 rounded-3xl bg-soft px-5 font-semibold transition-transform active:scale-[0.97] aria-pressed:bg-action aria-pressed:text-on-action";
const LINES = "flex flex-col text-[17px] leading-snug";

/** In the morning, once: also how to feel and what to remember. */
const GLANCE_MS = 3_000;

export function MorningCard({ date, fresh, onDone }: { date: LocalDate; fresh: ReturnType<typeof useFreshCard>; onDone(): void }) {
  const now = useCard(date);
  const { tab } = useTab();
  const looking = useVisible() && tab === "today";
  const [seen, setSeen] = useState(false);
  const [kept, keep] = useState<Pick<typeof now, "card" | "practice"> | null>(null);
  const reading = fresh === "reading" && !seen;
  // While he reads, no answer changes the card under his eyes. It is there when he comes back, or in "For today".
  if (looking && fresh && !reading && !kept) keep({ card: now.card, practice: now.practice });
  if (!looking && seen) setSeen(false);
  if (!looking && kept) keep(null);
  // A glance is not reading yet: right after opening, the first sync can still bring entries from the other device.
  const shown = looking && !reading;
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setSeen(true), GLANCE_MS);
    return () => clearTimeout(timer);
  }, [shown]);
  const { card, practice } = kept ?? now;
  return (
    <section aria-labelledby="morning-card" className="rounded-[28px] border border-ink/10 px-6 py-5 lg:p-8">
      <h2 id="morning-card" className="text-2xl font-semibold leading-tight">
        Good morning
      </h2>
      <p role="status" className={reading ? "mt-4 min-h-60 text-muted" : "sr-only"}>
        {reading && "Reading your last days…"}
      </p>
      {!reading && <Morning card={card} practice={practice} onDone={onDone} />}
    </section>
  );
}

function Morning({ card, practice, onDone }: Pick<ReturnType<typeof useCard>, "card" | "practice"> & { onDone(): void }) {
  return (
    <>
      <dl className={`mt-3 gap-2.5 lg:mt-6 lg:gap-5 lg:text-lg ${LINES}`}>
        <Line short name="Feel">
          <strong className="font-semibold">{card.feel}</strong>
        </Line>
        <Line short name="Remember">{card.remember}</Line>
        <Line short name="Focus">
          <strong className="font-semibold">{card.focus}</strong>
        </Line>
        <Line short name="If I feel">{`${card.watch_emotion}: ${lower(card.watch_how)}`}</Line>
        <Line short name="Practice">{PRACTICES[practice]}</Line>
      </dl>
      {card.note && <p className="mt-4 break-words rounded-[20px] bg-soft px-5 py-4">{card.note}</p>}
      <Button className="mt-3 lg:mt-6" onClick={onDone}>
        Done
      </Button>
      {card.from && <p className="mt-4 text-[15px] text-muted">{card.from}</p>}
    </>
  );
}

/** All day, from the first day: one focus, one feeling and how to handle it, one habit, and one thing to do for how he feels. */
export function ForToday({ date }: { date: LocalDate }) {
  const { card, practice, todo, save } = useCard(date);
  const { open } = useWrite();
  const [done, say] = useDidIt(date);
  const [editing, setEditing] = useState(false);
  return (
    <section aria-labelledby="for-today">
      <div className="flex items-center justify-between gap-4">
        <h2 id="for-today" className="text-xl font-semibold">
          For today
        </h2>
        <button
          type="button"
          aria-label="Edit focus"
          onClick={() => setEditing(true)}
          className="-mr-2 min-h-11 px-2 font-semibold text-muted"
        >
          Edit
        </button>
      </div>
      <dl className={`mt-1 gap-3 ${LINES}`}>
        <Line short name="Focus">
          <strong className="font-semibold">{card.focus}</strong>
        </Line>
        <Line short name="If I feel">{`${card.watch_emotion}: ${lower(card.watch_how)}`}</Line>
        <Line short name="Practice">
          {PRACTICES[practice]}
          <button
            type="button"
            aria-pressed={done === true}
            onClick={() => say(done ? null : true)}
            className={`mt-2 block ${PRESS}`}
          >
            Did it
          </button>
        </Line>
        {todo && (
          <Line short name="To do">
            {"did" in todo ? (
              `${ACTIVITIES[todo.did.activity].name}. Done${todo.did.lighter ? ", and it got lighter" : ""}.`
            ) : (
              <>
                <strong className="font-semibold">{`${withMinutes(todo.todo.activity)}.`}</strong> {lineOf(todo.todo)}
                <button type="button" onClick={() => open({ kind: "do", ...todo })} className={`mt-2 block ${PRESS}`}>
                  Do it now
                </button>
              </>
            )}
          </Line>
        )}
      </dl>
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
