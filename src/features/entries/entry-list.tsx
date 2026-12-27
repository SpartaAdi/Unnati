"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { NoteForm } from "@/features/notes/note-form";
import { useWrite } from "@/features/write/write-provider";
import { isPage, latestFirst } from "@/lib/coach/journal";
import { goodReply, toughReply } from "@/lib/coach/replies";
import { useRecords, useSettings, useStore } from "@/lib/data-provider";
import { dateLabel, type LocalDate, timeLabel } from "@/lib/day";

/**
 * Everything he wrote on a day, newest first. A tap opens it. Shows nothing on a day without any.
 * `titled` is off where a button above already names the day. With `ids` it shows those entries, whatever their day.
 */
export function EntryList({
  date,
  ids,
  title,
  titled = true,
}: {
  date?: LocalDate;
  ids?: string[];
  title: string;
  titled?: boolean;
}) {
  const titleId = useId();
  const { timeZone } = useSettings();
  const { open } = useWrite();
  const checks = useRecords("mood_checks");
  const goodThings = useRecords("good_things");
  const wins = useRecords("wins");
  const { put } = useStore();
  const [editing, setEditing] = useState<string | null>(null);
  const good = goodThings.find((g) => g.id === editing);

  const list = [
    ...checks.map((c) => {
      const worked = goodReply(c);
      const under = toughReply(c)?.under;
      return {
        ...c,
        label: c.emotion ?? (c.side === "good" ? "Good" : "Tough"),
        good: false,
        page: isPage(c),
        line: worked?.worked ?? (under && `Under it: ${under}`),
        win: !!worked?.win && c.source !== "activity" && !isPage(c) && !wins.some((w) => w.situation_id === c.id),
      };
    }),
    ...goodThings.map((g) => ({ ...g, side: "good" as const, label: "One good thing", good: true, page: false, line: null, win: false })),
  ]
    .filter((e) => (ids ? ids.includes(e.id) : e.local_date === date))
    .sort(latestFirst);

  return (
    <>
      {list.length > 0 && (
        <section aria-labelledby={titleId}>
          <h2 id={titleId} className={titled ? "text-xl font-semibold" : "sr-only"}>
            {title}
          </h2>
          <ul aria-labelledby={titleId} className="mt-2">
            {list.map((entry) => (
              <li key={entry.id} className="border-b border-soft last:border-b-0">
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
                      <span className="min-w-0 font-semibold wrap-anywhere">{entry.label}</span>
                      <span className="shrink-0 text-[15px] text-muted">
                        {ids ? dateLabel(entry.local_date) : entry.page ? "From my journal" : timeLabel(new Date(entry.created_at), timeZone)}
                      </span>
                    </span>
                    {entry.note && (
                      <span data-testid="note" className="line-clamp-4 whitespace-pre-wrap break-words font-his">
                        {entry.note}
                      </span>
                    )}
                    {entry.line && <span className="mt-1 block break-words text-[15px] text-muted">{entry.line}</span>}
                  </span>
                </button>
                {entry.win && (
                  <Button
                    variant="quiet"
                    className="mb-3 ml-6 min-h-11 px-5"
                    onClick={() => put("wins", { note: entry.note, situation_id: entry.id, source: "suggested" })}
                  >
                    Keep it as a win
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      <Dialog page open={!!good} onClose={() => setEditing(null)} title="One good thing">
        {good && <NoteForm key={good.id} table="good_things" entry={good} onDone={() => setEditing(null)} />}
      </Dialog>
    </>
  );
}
