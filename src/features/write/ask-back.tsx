"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { LongText } from "@/components/ui/long-text";
import type { RecordOf } from "@/lib/records";
import { useCoach } from "./use-coach";
import { aside } from "./views";

type Check = RecordOf<"mood_checks">;

/**
 * The one question that a reply may ask back. What he answers belongs to the entry, and the reply is made once more
 * with it. There is never a second question.
 */
export function AskBack({ check, ask, onAnswered }: { check: Check; ask?: string; onAnswered(entry: Check): void }) {
  const { answerBack } = useCoach();
  const [writing, setWriting] = useState(false);
  const back = check.review?.back;
  const question = back?.question ?? ask;
  if (!question || check.is_private) return null;
  return (
    <section aria-label="A question back" className="mt-8 rounded-[20px] border border-ink/15 px-5 py-4">
      {writing ? (
        <LongText
          draftKey={`back:${check.id}`}
          initialText={back?.answer}
          label={question}
          buttons={({ submit, empty, tooLong }) => (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <Button
                disabled={(empty && !back) || tooLong}
                onClick={() =>
                  submit(async (answer) => {
                    const entry = await answerBack(check.id, answer ? { question, answer } : null);
                    setWriting(false);
                    if (entry) onAnswered(entry);
                  })
                }
              >
                Save
              </Button>
              <button type="button" onClick={() => setWriting(false)} className={aside}>
                Not now
              </button>
            </div>
          )}
        />
      ) : (
        <>
          <p className="break-words font-semibold leading-snug">{question}</p>
          {back && <p className="mt-2 whitespace-pre-wrap break-words font-his">{back.answer}</p>}
          <button type="button" onClick={() => setWriting(true)} className={`mt-1 ${aside}`}>
            {back ? "Change" : "Answer"}
          </button>
        </>
      )}
    </section>
  );
}
