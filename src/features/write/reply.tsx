"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { ToughLines } from "@/features/coach/reply-lines";
import type { Todo } from "@/lib/coach/activities";
import type { ToughReply } from "@/lib/coach/asks";
import { type Choice, CHOICES, isPattern } from "@/lib/coach/playbook";
import { choiceOrder } from "@/lib/coach/tally";
import { useRecords, useSettings, useStore } from "@/lib/data-provider";
import { addDays, localDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";
import { AskBack } from "./ask-back";
import { TodoCard, useTodos } from "./todo-card";
import { useCoach } from "./use-coach";
import { aside, Correct, Leave, Ways } from "./views";

type Check = RecordOf<"mood_checks">;

/** While the AI reads. It never holds him: he can go on, and after a few seconds it does so by itself. */
export function Moment({
  waiting,
  until,
  onGiveUp,
  children = "Saved. Reading what you wrote.",
}: {
  waiting: boolean;
  until: number;
  onGiveUp(): void;
  children?: string;
}) {
  const giveUp = useEffectEvent(onGiveUp);
  useEffect(() => {
    const timer = setTimeout(giveUp, waiting ? Math.max(0, until - Date.now()) : 0);
    return () => clearTimeout(timer);
  }, [waiting, until]);
  return (
    <>
      <p role="status" className="text-lg text-muted">
        {children}
      </p>
      <button type="button" onClick={onGiveUp} className={`mt-4 ${aside}`}>
        Don&apos;t wait
      </button>
    </>
  );
}

/** What happened, the story around it, and one way out. The way that the AI suggests comes first. */
export function ReplyPage({
  check,
  reply,
  onChoose,
  onDo,
  onAnswered,
  onMissed,
  onClose,
}: {
  check: Check;
  reply: ToughReply;
  onChoose(choice: Choice): void;
  onDo(todo: Todo): void;
  /** The reply is made once more. */
  onAnswered(entry: Check): void;
  onMissed(): void;
  onClose(): void;
}) {
  const { change } = useCoach();
  const checks = useRecords("mood_checks");
  const situations = useRecords("situations");
  const todos = useTodos(check);
  const [changing, setChanging] = useState(false);
  const pattern = isPattern(check.review?.pattern) ? check.review.pattern : null;
  const order = [reply.way, ...choiceOrder(pattern, situations, checks).filter((c) => c !== reply.way)];
  return (
    <>
      <button type="button" aria-expanded={changing} onClick={() => setChanging(!changing)} className={`-mt-3 mb-2 ${aside}`}>
        {changing ? "That's right" : "Change"}
      </button>
      {changing && (
        <div className="mb-8 mt-2">
          <Correct check={check} />
        </div>
      )}
      <ToughLines reply={reply} short />
      <AskBack check={check} ask={reply.ask} onAnswered={onAnswered} />
      <Ways order={order} onChoose={onChoose} />
      <TodoCard todos={todos} onStart={onDo} />
      <Leave check={check} onClose={onClose}>
        <button
          type="button"
          onClick={async () => {
            await change(check, { review: { reply: { ...reply, missed: true } } });
            onMissed();
          }}
          className={aside}
        >
          Not quite right
        </button>
      </Leave>
    </>
  );
}

/** Three times in one day is going round in circles. So it is something to do now, and nothing more to think about. */
export function Again({
  check,
  times,
  onChoose,
  onDo,
  onClose,
}: {
  check: Check;
  times: number;
  onChoose(choice: Choice): void;
  onDo(todo: Todo): void;
  onClose(): void;
}) {
  const { put } = useStore();
  const { keepOpen } = useCoach();
  const { timeZone } = useSettings();
  return (
    <>
      <p className="text-lg">
        {times === 3 ? "This is the third time today." : `This has come up ${times} times today.`} Say it, do one thing, or
        leave it until tomorrow.
      </p>
      <div role="group" aria-label="Ways out" className="mt-6 flex flex-col gap-3">
        {(["say", "do"] as const).map((choice) => (
          <Button key={choice} variant="quiet" onClick={() => onChoose(choice)}>
            {CHOICES[choice]}
          </Button>
        ))}
        <Button
          variant="quiet"
          onClick={async () => {
            const { id } = await keepOpen(check.id, check.note);
            await put("situations", { id, due_on: addDays(localDate(new Date(), timeZone), 1) });
            onClose();
          }}
        >
          Leave it until tomorrow
        </Button>
      </div>
      <TodoCard todos={useTodos(check, { noWriting: true })} onStart={onDo} />
    </>
  );
}
