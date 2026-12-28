import type { TaskSaid as Said } from "@/lib/coach/task";
import { PRESS } from "./for-today";
import type { useTask } from "./use-task";

const HOW: [Said, string][] = [
  ["full", "Did it"],
  ["small", "Small version"],
  ["no", "Not today"],
];

/** At the end of the day: how it went with the one thing. */
export function TaskSaid({ task, said, say }: Pick<ReturnType<typeof useTask>, "task" | "said" | "say">) {
  return (
    <div className="mb-8">
      <p className="text-[15px] text-muted">Your one thing</p>
      <p className="mt-1 break-words font-semibold">{task.full}</p>
      <div className="mt-3 flex flex-wrap gap-2.5">
        {HOW.map(([answer, words]) => (
          <button key={answer} type="button" aria-pressed={said === answer} onClick={() => say(said === answer ? null : answer)} className={PRESS}>
            {words}
          </button>
        ))}
      </div>
    </div>
  );
}
