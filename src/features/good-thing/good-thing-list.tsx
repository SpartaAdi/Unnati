"use client";

import { useEffect, useId, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { useRecords, useStore } from "@/lib/data-provider";
import type { LocalDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";
import { clearDraft, draftNames } from "@/lib/store/drafts";
import { GoodThingForm } from "./good-thing-form";

/** Newest first. Shows nothing on a day without any. */
export function GoodThingList({ date }: { date: LocalDate }) {
  const titleId = useId();
  const all = useRecords("good_things");
  const entries = all.filter((entry) => entry.local_date === date);
  const { isDeleted } = useStore();
  const [editing, setEditing] = useState<RecordOf<"good_things"> | null>(null);

  // A deleted entry leaves no text behind, wherever it was deleted. An open box is left alone until it closes.
  useEffect(() => {
    if (editing) return;
    for (const name of draftNames()) {
      if (name.startsWith("good:") && isDeleted("good_things", name.slice("good:".length))) clearDraft(name);
    }
  }, [all, editing, isDeleted]);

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
