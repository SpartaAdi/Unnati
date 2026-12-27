"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { useProofs } from "@/features/write/proof";
import { useWrite } from "@/features/write/write-provider";
import { isPattern, PLAYBOOK } from "@/lib/coach/playbook";
import { proofLine } from "@/lib/coach/proof";
import { useRecords, useStore } from "@/lib/data-provider";
import { addDays, type LocalDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";
import { type Ask, askAbout, isMeeting, openSituations } from "@/lib/situations";

const AT_MOST = 3;
const QUESTION: Record<Exclude<Ask, "finish">, string> = {
  met: "Is the meeting over?",
  said: "Did you say it?",
  did: "Did you do it?",
  still: "Still on your mind?",
  week: "This has been open for a week. Let it go?",
};

/**
 * What he is still carrying, oldest first. It asks about one at a time, and never hides the one it asks about.
 * `quiet`: on a day with a private entry it asks nothing.
 */
export function OpenList({ now, today, quiet }: { now: Date; today: LocalDate; quiet: boolean }) {
  const titleId = useId();
  const situations = useRecords("situations");
  const checks = useRecords("mood_checks");
  const { put, remove } = useStore();
  const before = useProofs();
  const { open } = useWrite();
  const [all, setAll] = useState(false);
  const list = openSituations(situations);
  if (!list.length) return null;

  const asked = quiet ? undefined : list.find((s) => (askAbout(s, today, now) ?? "finish") !== "finish");
  const few = list.slice(0, AT_MOST);
  const shown = all ? list : asked && !few.includes(asked) ? [asked, ...few.slice(0, -1)] : few;
  const close = (s: RecordOf<"situations">) =>
    put("situations", { id: s.id, status: "closed", closed_at: new Date().toISOString() });
  const wait = (s: RecordOf<"situations">, days: number) => put("situations", { id: s.id, due_on: addDays(today, days) });

  const answers = (s: RecordOf<"situations">, ask: Ask): [string, () => void][] => {
    // Nothing would ever show its words again, so they go.
    const gone = () => remove("situations", s.id);
    if (ask === "week") return [["Let it go", isMeeting(s) ? gone : () => close(s)], ["Keep it", () => wait(s, 30)]];
    if (ask === "still") return [["No, it's gone", () => close(s)], ["Yes", () => wait(s, 1)]];
    return [
      ["Yes", () => open({ kind: "outcome", id: s.id })],
      ["Not yet", () => wait(s, 1)],
      ask === "met" ? ["It didn't happen", gone] : ["Let it go", () => close(s)],
    ];
  };

  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId} className="text-xl font-semibold">
        Still open
      </h2>
      <ul aria-labelledby={titleId} className="mt-2">
        {shown.map((s) => {
          const pattern = checks.find((c) => c.id === s.mood_check_id)?.review?.pattern;
          const ask = s === asked ? askAbout(s, today, now) : null;
          return (
            <li key={s.id} className="border-b border-soft py-3 last:border-b-0">
              <button
                type="button"
                onClick={() => open({ kind: "clear", id: s.id })}
                className="block min-h-11 w-full text-left"
              >
                <span className="block font-semibold">
                  {isMeeting(s) ? "Before a meeting" : isPattern(pattern) ? PLAYBOOK[pattern].name : "Tough"}
                </span>
                <span className={`line-clamp-2 break-words text-muted ${s.choice === "let_go" ? "" : "font-his"}`}>
                  {s.choice === "let_go" ? "Letting it go" : (s.words ?? s.note ?? s.feared)}
                </span>
              </button>
              {ask && ask !== "finish" && (
                <div className="mt-3 flex flex-wrap items-center gap-2.5">
                  <p className="w-full font-semibold">{QUESTION[ask]}</p>
                  {(ask === "said" || ask === "did") && before.length > 0 && (
                    <p className="w-full text-muted">{proofLine(before)}</p>
                  )}
                  {answers(s, ask).map(([label, act]) => (
                    <Button key={label} variant="quiet" className="min-h-11 px-5" onClick={act}>
                      {label}
                    </Button>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {list.length > shown.length && (
        <button type="button" onClick={() => setAll(true)} className="mt-1 min-h-11 font-semibold text-muted">
          {`and ${list.length - shown.length} more`}
        </button>
      )}
    </section>
  );
}
