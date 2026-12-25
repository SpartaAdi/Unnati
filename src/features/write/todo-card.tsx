"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { isWritten, lineOf, type Todo, todosFor, withMinutes } from "@/lib/coach/activities";
import { useRecords } from "@/lib/data-provider";
import type { RecordOf } from "@/lib/records";

/** What fits a hard entry, the best first. `noWriting`: when he has thought about it enough. */
export function useTodos(check: RecordOf<"mood_checks">, { noWriting }: { noWriting?: boolean } = {}): Todo[] {
  const rows = useRecords("activities");
  const sprint = useRecords("sprints").findLast((s) => s.status === "active") ?? null;
  return todosFor(check, { rows, sprint }).filter((t) => !noWriting || !isWritten(t.activity));
}

/** One thing to do for how he feels, and the next one if this is not for him. */
export function TodoCard({ todos, onStart }: { todos: Todo[]; onStart(todo: Todo): void }) {
  const id = useId();
  const [at, setAt] = useState(0);
  if (!todos.length) return null;
  const todo = todos[at % todos.length];
  return (
    <section aria-labelledby={id} className="mt-8 rounded-[20px] border border-ink/15 px-5 py-4">
      <h3 id={id} className="text-[15px] text-muted">
        To feel better
      </h3>
      <div aria-live="polite">
        <p className="mt-1 font-semibold">{withMinutes(todo.activity)}</p>
        <p className="mt-1 break-words leading-snug">{lineOf(todo)}</p>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
        <Button variant="quiet" onClick={() => onStart(todo)}>
          Do it now
        </Button>
        {todos.length > 1 && (
          <button
            type="button"
            onClick={() => setAt(at + 1)}
            className="min-h-11 font-semibold text-muted underline-offset-4 hover:underline"
          >
            Another one
          </button>
        )}
      </div>
    </section>
  );
}
