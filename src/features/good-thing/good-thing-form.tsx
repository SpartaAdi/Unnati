"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { LongText } from "@/components/ui/long-text";
import { useStore } from "@/lib/data-provider";
import type { RecordOf } from "@/lib/records";
import { EntryDeleted } from "@/lib/store/local-store";

/** Adds a good thing, or edits the one it is given. */
export function GoodThingForm({ entry, onDone }: { entry?: RecordOf<"good_things">; onDone(): void }) {
  const { put, remove } = useStore();
  const [sure, setSure] = useState(false);

  async function save(note: string) {
    // Nothing changed here, so a newer version from another device must stay.
    if (note === entry?.note) return onDone();
    try {
      await put("good_things", { id: entry?.id, note });
    } catch (error) {
      if (!(error instanceof EntryDeleted)) throw error;
      // Deleted on another device while being edited here: the new words are kept as a new entry.
      await put("good_things", { note });
    }
    onDone();
  }

  return (
    <>
      <LongText
        draftKey={entry ? `good:${entry.id}` : "good"}
        initialText={entry?.note ?? ""}
        label="What went well, or what are you grateful for?"
        onSubmit={save}
        submitLabel="Save"
      />
      {entry && (
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-soft pt-5">
          {sure && <p className="w-full font-semibold">Delete this for good?</p>}
          <Button
            variant="quiet"
            onClick={async () => {
              if (!sure) return setSure(true);
              await remove("good_things", entry.id);
              onDone();
            }}
          >
            Delete
          </Button>
          {sure && (
            <Button variant="quiet" onClick={() => setSure(false)}>
              Keep it
            </Button>
          )}
        </div>
      )}
    </>
  );
}
