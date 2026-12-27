"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { LongText, ROOM_ABOUT_HIM } from "@/components/ui/long-text";
import { useTold } from "@/features/talk/use-told";
import { aside } from "@/features/write/views";
import { useRecords } from "@/lib/data-provider";
import { dateLabel } from "@/lib/day";
import type { RecordOf } from "@/lib/records";

/** Everything he told outside of his entries, newest first. What he deletes takes along the lines that came only from it. */
export function ToldList() {
  const id = useId();
  const about = useRecords("app_settings")[0]?.memory ?? "";
  const answers = useRecords("talk").filter((t) => t.answer).reverse();
  const { saveAbout } = useTold();
  const [editing, setEditing] = useState(false);
  return (
    <section aria-labelledby={id}>
      <h3 id={id} className="text-xl font-semibold">
        What you told me
      </h3>
      {!answers.length && !about && <p className="mt-2 text-muted">Nothing yet.</p>}
      <ul>
        {answers.map((row) => (
          <Answer key={row.id} row={row} />
        ))}
        {about && (
          <li className="py-4">
            {editing ? (
              <Edit draftKey="memory" text={about} label="About you" max={ROOM_ABOUT_HIM} onSave={saveAbout} onDone={() => setEditing(false)} />
            ) : (
              <Told question="About you" answer={about}>
                <button type="button" onClick={() => setEditing(true)} className={aside}>
                  Edit
                </button>
              </Told>
            )}
          </li>
        )}
      </ul>
    </section>
  );
}

function Answer({ row }: { row: RecordOf<"talk"> }) {
  const { saveAnswer, deleteAnswer } = useTold();
  const [editing, setEditing] = useState(false);
  const [sure, setSure] = useState(false);
  const { id, question, answer, past, local_date } = row;
  return (
    <li className="border-b border-soft py-4 last:border-b-0">
      {editing ? (
        <Edit draftKey={`told:${id}`} text={answer!} label={question!} onSave={(text) => saveAnswer(row, text)} onDone={() => setEditing(false)} />
      ) : (
        <Told question={question!} answer={answer!} day={dateLabel(local_date)}>
          {/* What he called long over stays as it is. Its words would open the help page once more. */}
          {!past && !sure && (
            <button type="button" onClick={() => setEditing(true)} className={aside}>
              Edit
            </button>
          )}
          {sure && <p className="w-full font-semibold">Delete it, and the lines that came only from it?</p>}
          <button type="button" onClick={() => (sure ? void deleteAnswer(id) : setSure(true))} className={aside}>
            Delete answer
          </button>
          {sure && (
            <button type="button" onClick={() => setSure(false)} className={aside}>
              Keep it
            </button>
          )}
        </Told>
      )}
    </li>
  );
}

function Told({ question, answer, day, children }: { question: string; answer: string; day?: string; children: React.ReactNode }) {
  const [whole, setWhole] = useState(false);
  const long = answer.length > 600;
  return (
    <>
      <p className="font-semibold break-words">{question}</p>
      {day && <p className="text-[15px] text-muted">{day}</p>}
      <p className={`mt-1 whitespace-pre-wrap break-words font-his ${long && !whole ? "line-clamp-6" : ""}`}>{answer}</p>
      <div className="flex flex-wrap gap-x-6">
        {long && !whole && (
          <button type="button" onClick={() => setWhole(true)} className={aside}>
            Show all
          </button>
        )}
        {children}
      </div>
    </>
  );
}

function Edit({ draftKey, text, label, max, onSave, onDone }: { draftKey: string; text: string; label: string; max?: number; onSave(text: string): Promise<unknown>; onDone(): void }) {
  return (
    <LongText
      draftKey={draftKey}
      initialText={text}
      label={label}
      max={max}
      buttons={({ submit, empty, tooLong }) => (
        <div className="flex gap-3">
          <Button
            disabled={empty || tooLong}
            onClick={() =>
              submit(async (now) => {
                if (now !== text) await onSave(now);
                onDone();
              })
            }
          >
            Save
          </Button>
          <Button variant="quiet" onClick={onDone}>
            Back
          </Button>
        </div>
      )}
    />
  );
}
