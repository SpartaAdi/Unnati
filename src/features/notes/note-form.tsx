"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { LongText } from "@/components/ui/long-text";
import { useStore } from "@/lib/data-provider";
import { EntryDeleted } from "@/lib/store/local-store";

const KINDS = {
  good_things: { label: "What went well, or what are you grateful for?", draft: "good" },
  wins: { label: "What did you do differently this time?", draft: "win" },
} as const;

/** Adds a good thing or a win, or edits the one it is given. */
export function NoteForm({
  table,
  entry,
  onDone,
}: {
  table: keyof typeof KINDS;
  entry?: { id: string; note: string | null };
  onDone(): void;
}) {
  const { put, remove } = useStore();
  const [sure, setSure] = useState(false);
  const { label, draft } = KINDS[table];
  const add = (note: string) =>
    table === "wins" ? put("wins", { note, source: "manual" }) : put("good_things", { note });

  async function save(note: string) {
    // Nothing changed here, so a newer version from another device must stay.
    if (note === entry?.note) return onDone();
    try {
      await (entry ? put(table, { id: entry.id, note }) : add(note));
    } catch (error) {
      if (!(error instanceof EntryDeleted)) throw error;
      // Deleted on another device while being edited here: the new words are kept as a new entry.
      await add(note);
    }
    onDone();
  }

  return (
    <>
      <LongText
        draftKey={entry ? `${draft}:${entry.id}` : draft}
        initialText={entry?.note ?? ""}
        label={label}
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
              await remove(table, entry.id);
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
