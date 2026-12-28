"use client";

import { useCallback, useMemo, useRef } from "react";
import { type BoxHandle, LongText } from "@/components/ui/long-text";
import { useCoach } from "@/features/write/use-coach";
import { soundsUnsafe } from "@/lib/coach/safety";
import { useStore } from "@/lib/data-provider";
import { useHelp } from "@/lib/help-context";
import type { RecordOf } from "@/lib/records";

type Row = RecordOf<"talk">;
type Boxes = Map<string, BoxHandle>;

/** One page of questions with one button for all of them. An empty box means that he left it out. */
export function useQuestions() {
  const { put } = useStore();
  const { putAside } = useCoach();
  const help = useHelp();
  const boxes = useRef<Boxes>(new Map());
  const attach = useCallback((id: string, box: BoxHandle | null) => {
    if (box) boxes.current.set(id, box);
    return () => void boxes.current.delete(id);
  }, []);
  /** True once all of it is saved and safe. Unsafe words become a private entry that knows its question, and help opens. */
  const save = useCallback(
    async (rows: Row[]): Promise<boolean> => {
      let [safe, saved] = [true, true];
      for (const { id } of rows) {
        const ok = await boxes.current.get(id)?.submit(async (text) => {
          if (!soundsUnsafe(text)) return void (await put("talk", { id, ...(text ? { answer: text } : { skipped: true }) }));
          await putAside(text, { talk: id });
          safe = false;
        });
        if (!ok) saved = false;
      }
      if (!safe) help.show();
      return safe && saved;
    },
    [put, putAside, help],
  );
  return useMemo(() => ({ attach, save }), [attach, save]);
}

export function Questions({ rows, attach, above }: { rows: Row[]; attach: ReturnType<typeof useQuestions>["attach"]; above?(row: Row): React.ReactNode }) {
  return (
    <div className="flex flex-col gap-8">
      {rows.map((row) => (
        <div key={row.id}>
          {above?.(row)}
          <LongText ref={(box) => attach(row.id, box)} draftKey={`talk:${row.id}`} label={row.question!} ownCheck />
        </div>
      ))}
    </div>
  );
}
