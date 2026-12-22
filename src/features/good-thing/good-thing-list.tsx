"use client";

import { useId, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { useRecords } from "@/lib/data-provider";
import type { LocalDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";
import { GoodThingForm } from "./good-thing-form";

/** Newest first. Shows nothing on a day without any. */
export function GoodThingList({ date }: { date: LocalDate }) {
  const titleId = useId();
  const entries = useRecords("good_things").filter((entry) => entry.local_date === date);
  const [editing, setEditing] = useState<RecordOf<"good_things"> | null>(null);

  return (
    <>
      {entries.length > 0 && (
        <section aria-labelledby={titleId}>
          <h2 id={titleId} className="text-xl font-semibold">
            Good things today
          </h2>
          <ul aria-labelledby={titleId} className="mt-2">
            {entries.toReversed().map((entry) => (
              <li key={entry.id} className="flex items-start gap-4 border-b border-soft py-3">
                <p className="min-w-0 flex-1 whitespace-pre-wrap break-words py-2.5">{entry.note}</p>
                <button
                  type="button"
                  onClick={() => setEditing(entry)}
                  className="-mr-2 min-h-11 shrink-0 px-2 font-semibold text-muted"
                >
                  Edit
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Dialog open={!!editing} onClose={() => setEditing(null)} title="Edit good thing">
        {editing && <GoodThingForm key={editing.id} entry={editing} onDone={() => setEditing(null)} />}
      </Dialog>
    </>
  );
}
