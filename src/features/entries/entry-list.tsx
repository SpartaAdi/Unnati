"use client";

import { useId, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { GoodThingForm } from "@/features/good-thing/good-thing-form";
import { useWrite } from "@/features/write/write-provider";
import { useRecords, useSettings } from "@/lib/data-provider";
import { type LocalDate, timeLabel } from "@/lib/day";

/** Everything he wrote on a day, newest first. A tap opens it. Shows nothing on a day without any. */
export function EntryList({ date, title }: { date: LocalDate; title: string }) {
  const titleId = useId();
  const { timeZone } = useSettings();
  const { open } = useWrite();
  const checks = useRecords("mood_checks");
  const goodThings = useRecords("good_things");
  const [editing, setEditing] = useState<string | null>(null);
  const good = goodThings.find((g) => g.id === editing);

  const list = [
    ...checks.map((c) => ({ ...c, label: c.emotion ?? (c.side === "good" ? "Good" : "Tough"), good: false })),
    ...goodThings.map((g) => ({ ...g, side: "good" as const, label: "One good thing", good: true })),
  ]
    .filter((e) => e.local_date === date)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));

  return (
    <>
      {list.length > 0 && (
        <section aria-labelledby={titleId}>
          <h2 id={titleId} className="text-xl font-semibold">
            {title}
          </h2>
          <ul aria-labelledby={titleId} className="mt-2">
            {list.map((entry) => (
              <li key={entry.id} className="border-b border-soft">
                <button
                  type="button"
                  onClick={() => (entry.good ? setEditing(entry.id) : open({ kind: "entry", id: entry.id }))}
                  className="flex min-h-14 w-full gap-3 py-3 text-left"
                >
                  <span
                    aria-hidden="true"
                    className={`mt-[7px] size-3 shrink-0 rounded-full ${entry.side === "good" ? "bg-good" : "bg-tough"}`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="font-semibold">{entry.label}</span>
                      <span className="shrink-0 text-[15px] text-muted">
                        {timeLabel(new Date(entry.created_at), timeZone)}
                      </span>
                    </span>
                    {entry.note && (
                      <span data-testid="note" className="line-clamp-4 whitespace-pre-wrap break-words">
                        {entry.note}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Dialog page open={!!good} onClose={() => setEditing(null)} title="One good thing">
        {good && <GoodThingForm key={good.id} entry={good} onDone={() => setEditing(null)} />}
      </Dialog>
    </>
  );
}
