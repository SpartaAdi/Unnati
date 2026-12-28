"use client";

import { useEffect, useState } from "react";
import { useTab } from "@/components/shell/tab-context";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Line } from "@/components/ui/line";
import { LongText } from "@/components/ui/long-text";
import { aside } from "@/features/write/views";
import { useWrite } from "@/features/write/write-provider";
import { ACTIVITIES, lineOf, withMinutes } from "@/lib/coach/activities";
import type { LocalDate } from "@/lib/day";
import { useVisible } from "@/lib/use-visible";
import { useCard } from "./use-card";
import type { useFreshCard } from "./use-fresh-card";
import { useTask } from "./use-task";

/** "Drop your shoulders" becomes "drop your shoulders", but "I wait" stays. */
const lower = (text: string) => (/^\p{Lu}\p{Ll}/u.test(text) ? text[0].toLowerCase() + text.slice(1) : text);

/** A button that stays pressed. */
export const PRESS =
  "min-h-11 rounded-3xl bg-soft px-5 font-semibold transition-transform active:scale-[0.97] aria-pressed:bg-action aria-pressed:text-on-action";
const LINES = "flex flex-col text-[17px] leading-snug";

/** What he can say about the one thing of a day. The small version counts like the full one. */
function OneThing({ date }: { date: LocalDate }) {
  const { task, small, setSmall, said, say } = useTask(date);
  return (
    <>
      <strong aria-live="polite" className="block break-words font-semibold">
        {small ? task.small : task.full}
      </strong>
      <span className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2">
        <button
          type="button"
          aria-pressed={said === "full" || said === "small"}
          onClick={() => say(said === "full" || said === "small" ? null : small ? "small" : "full")}
          className={PRESS}
        >
          Did it
        </button>
        {said !== "full" && said !== "small" && (
          <button type="button" onClick={() => setSmall(!small)} className={aside}>
            {small ? "The full one" : "Small version today"}
          </button>
        )}
      </span>
    </>
  );
}

/** In the morning, once: also what to aim for and what to remember. */
const GLANCE_MS = 3_000;

export function MorningCard({ date, fresh, onDone }: { date: LocalDate; fresh: ReturnType<typeof useFreshCard>; onDone(): void }) {
  const now = useCard(date);
  const { tab } = useTab();
  const looking = useVisible() && tab === "today";
  const [seen, setSeen] = useState(false);
  const { task, small } = useTask(date);
  const [kept, keep] = useState<Pick<typeof now, "card" | "task"> | null>(null);
  const reading = fresh === "reading" && !seen;
  // While he reads, no answer changes the card under his eyes. It is there when he comes back, or in "For today".
  if (looking && fresh && !reading && !kept) keep({ card: now.card, task });
  if (!looking && seen) setSeen(false);
  if (!looking && kept) keep(null);
  // A glance is not reading yet: right after opening, the first sync can still bring entries from the other device.
  const shown = looking && !reading;
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setSeen(true), GLANCE_MS);
    return () => clearTimeout(timer);
  }, [shown]);
  const shows = kept ?? { card: now.card, task };
  return (
    <section aria-labelledby="morning-card" className="rounded-[28px] border border-ink/10 px-6 py-5 lg:p-8">
      <h2 id="morning-card" className="text-2xl font-semibold leading-tight">
        Good morning
      </h2>
      <p role="status" className={reading ? "mt-4 min-h-60 text-muted" : "sr-only"}>
        {reading && "Reading your last days…"}
      </p>
      {!reading && <Morning card={shows.card} task={small ? shows.task.small : shows.task.full} onDone={onDone} />}
    </section>
  );
}

function Morning({ card, task, onDone }: { card: ReturnType<typeof useCard>["card"]; task: string; onDone(): void }) {
  return (
    <>
      <dl className={`mt-3 gap-2.5 lg:mt-6 lg:gap-5 lg:text-lg ${LINES}`}>
        <Line short name="Aim for">
          <strong className="font-semibold">{card.feel}</strong>
        </Line>
        <Line short name="Remember">{card.remember}</Line>
        <Line short name="Watch for">{`${card.watch_emotion}: ${lower(card.watch_how)}`}</Line>
        <Line short name="One thing">
          <strong className="font-semibold">{task}</strong>
        </Line>
      </dl>
      {card.note && <p className="mt-4 break-words rounded-[20px] bg-soft px-5 py-4">{card.note}</p>}
      <Button className="mt-3 lg:mt-6" onClick={onDone}>
        Done
      </Button>
      {card.from && <p className="mt-4 text-[15px] text-muted">{card.from}</p>}
    </>
  );
}

/** All day, from the first day: one thing to do, one feeling and how to handle it, and something that does him good. */
export function ForToday({ date }: { date: LocalDate }) {
  const { card, task, todo, save } = useCard(date);
  const { open } = useWrite();
  const [editing, setEditing] = useState(false);
  return (
    <section aria-labelledby="for-today">
      <div className="flex items-center justify-between gap-4">
        <h2 id="for-today" className="text-xl font-semibold">
          For today
        </h2>
        <button
          type="button"
          aria-label="Edit the one thing"
          onClick={() => setEditing(true)}
          className="-mr-2 min-h-11 px-2 font-semibold text-muted"
        >
          Edit
        </button>
      </div>
      <dl className={`mt-1 gap-3 ${LINES}`}>
        <Line short name="One thing">
          <OneThing date={date} />
        </Line>
        <Line short name="Watch for">{`${card.watch_emotion}: ${lower(card.watch_how)}`}</Line>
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
      <Dialog page open={editing} onClose={() => setEditing(false)} title="Today's one thing">
        <LongText
          draftKey="focus-today"
          initialText={task.full}
          label="What will you do today?"
          max={300}
          onSubmit={async (focus) => {
            // Unchanged, it is still the one that thought of it.
            if (focus !== task.full) await save({ focus });
            setEditing(false);
          }}
        />
      </Dialog>
    </section>
  );
}
