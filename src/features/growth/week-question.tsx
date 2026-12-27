"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { LongText } from "@/components/ui/long-text";
import { Tick } from "@/components/ui/tick";
import { useCoach } from "@/features/write/use-coach";
import { KEEP } from "@/features/write/keep";
import { aside } from "@/features/write/views";
import { type Asked, usable, weekQuestion } from "@/lib/coach/drives";
import { justTough } from "@/lib/coach/safety";
import { rowOf } from "@/lib/coach/week";
import { usePutDay, useRecords, useStore } from "@/lib/data-provider";
import type { LocalDate } from "@/lib/day";
import { useNow } from "@/lib/use-now";

/** One question a week, one layer deeper. Never right after a hard moment. */
export function WeekQuestion({ sunday }: { sunday: LocalDate }) {
  const now = useNow();
  const checks = useRecords("mood_checks");
  const profiles = useRecords("profiles");
  const putDay = usePutDay();
  const { put } = useStore();
  const { forget } = useCoach();
  const [editing, setEditing] = useState<string | null>(null);
  const [earlier, setEarlier] = useState(false);

  const row = rowOf(profiles, sunday);
  const asked = row?.interview?.at(-1);
  const fromAi = usable(row?.week, checks, profiles) ? row?.week?.question : null;
  const old = profiles.filter((p) => p.id !== row?.id && p.interview?.at(-1)?.answer).reverse();

  /** One answer in a row. The AI's words that came from it go when it goes, or stays here. */
  async function change(id: string, to: Asked) {
    await put("profiles", { id, interview: [to] });
    if (to.kept || !to.answer) await forget(id);
    setEditing(null);
  }
  const first = (answer: string, kept: boolean) =>
    putDay("profiles", sunday, {
      interview: [{ question: weekQuestion(sunday, fromAi), answer, at: new Date().toISOString(), ...(kept && { kept }) }],
    });

  const one = (id: string, said: Asked) =>
    editing === id ? (
      <Form key={id} draftKey={`week:${id}`} asked={said} onSave={(answer, kept) => change(id, { question: said.question, answer, at: said.at, ...(kept && { kept }) })} />
    ) : (
      <div key={id}>
        <p className="font-semibold">{said.question}</p>
        <p className="mt-2 whitespace-pre-wrap break-words font-his">{said.answer}</p>
        {said.kept && <p className="mt-1 text-[15px] text-muted">Kept here</p>}
        <div className="flex gap-6">
          <button type="button" onClick={() => setEditing(id)} className={aside}>
            Edit answer
          </button>
          <button type="button" onClick={() => change(id, { question: said.question, answer: "", at: said.at })} className={aside}>
            Delete answer
          </button>
        </div>
      </div>
    );

  const asks = !asked && now && !justTough(now, checks);
  if (!asks && !asked?.answer && !old.length) return null;
  return (
    <section aria-label="One question a week" className="mt-8 flex flex-col gap-6">
      {row && asked?.answer && one(row.id, asked)}
      {asks && (
        <Form
          draftKey={`week:${sunday}`}
          asked={{ question: weekQuestion(sunday, fromAi), answer: "", at: "" }}
          onSave={first}
          onSkip={() => first("", false)}
        />
      )}
      {old.length > 0 && !earlier && (
        <button type="button" onClick={() => setEarlier(true)} className={`self-start ${aside}`}>
          Earlier answers
        </button>
      )}
      {earlier && old.map((p) => one(p.id, p.interview!.at(-1)!))}
    </section>
  );
}

function Form({
  draftKey,
  asked,
  onSave,
  onSkip,
}: {
  draftKey: string;
  asked: Asked;
  onSave(answer: string, kept: boolean): Promise<unknown>;
  onSkip?(): void;
}) {
  const [kept, setKept] = useState(!!asked.kept);
  return (
    <LongText
      draftKey={draftKey}
      initialText={asked.answer}
      label={asked.question}
      buttons={({ submit, empty, tooLong }) => (
        <>
          <Tick label={KEEP} checked={kept} onChange={setKept} />
          <div className="mt-3 flex gap-3">
            <Button disabled={empty || tooLong} onClick={() => submit(async (text) => void (await onSave(text, kept)))}>
              Save
            </Button>
            {onSkip && (
              <Button variant="quiet" onClick={onSkip}>
                Skip
              </Button>
            )}
          </div>
        </>
      )}
    />
  );
}
