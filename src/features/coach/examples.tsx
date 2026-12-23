"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { aside } from "@/features/write/views";
import type { Answers } from "@/lib/coach/asks";
import { exampleAsk } from "@/lib/coach/material";
import { judge, judgeAgain, judged } from "@/lib/coach/meter";
import { TRY } from "@/lib/coach/try.data";
import { CHOICES } from "@/lib/coach/playbook";
import { NOT_CONNECTED, useGemini } from "./coach-provider";
import { GoodLines, ToughLines } from "./reply-lines";

type Answer = Answers["tough"] | Answers["good"];

/** Invented entries, one at a time, so he can judge the replies before Gemini reads anything of his. */
export function Examples() {
  const { tryOut } = useGemini();
  const [marks, setMarks] = useState(judged);
  const [at, setAt] = useState(() => {
    const next = TRY.findIndex((_, i) => !(i in marks));
    return next < 0 ? TRY.length : next;
  });
  const [attempt, setAttempt] = useState(0);
  const [got, setGot] = useState<{ key: string; answer: Answer | null; why?: string } | null>(null);
  const example = TRY[at];
  const key = `${at}/${attempt}`;

  useEffect(() => {
    if (!example) return;
    let left = false;
    void tryOut(exampleAsk(example)).then((now) => !left && setGot({ key, ...now }));
    return () => {
      left = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one request for each example shown, or tried again
  }, [key]);

  const wrong = Object.keys(marks).filter((i) => !marks[+i]).map((i) => +i + 1).sort((a, b) => a - b);
  if (!example)
    return (
      <>
        <p className="text-lg font-semibold">
          {wrong.length ? `${wrong.length} of ${TRY.length} felt wrong: ${wrong.join(", ")}.` : `All ${TRY.length} felt right.`}
        </p>
        <Button
          variant="quiet"
          className="mt-6"
          onClick={() => {
            judgeAgain();
            setMarks({});
            setAt(0);
            setAttempt((n) => n + 1);
          }}
        >
          Start again
        </Button>
      </>
    );

  const waiting = got?.key !== key;
  const answer = waiting ? null : got.answer;
  const next = () => setAt(at + 1);
  const mark = (right: boolean) => {
    judge(at, right);
    setMarks({ ...marks, [at]: right });
    next();
  };
  return (
    <>
      <p className="text-muted">{`Example ${at + 1} of ${TRY.length}. Invented, nothing here is yours.`}</p>
      <p className="mt-3 break-words rounded-[20px] bg-soft px-5 py-4 text-[17px] leading-[1.5]">{example.text}</p>
      <div className="mt-6" aria-live="polite">
        {waiting ? (
          <p className="text-muted">One moment</p>
        ) : !answer ? (
          <p>{got?.why === "no_key" ? NOT_CONNECTED : "No answer this time."}</p>
        ) : "danger" in answer ? (
          <p>Gemini thinks that someone may be in danger here. The app would show who to call.</p>
        ) : "way" in answer ? (
          <>
            <p className="mb-4 text-xl font-semibold">{answer.feeling}</p>
            <ToughLines reply={answer} />
            <p className="mt-4 text-muted">{`It suggests: ${CHOICES[answer.way]}`}</p>
          </>
        ) : (
          <GoodLines reply={answer} />
        )}
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {answer ? (
          <>
            <Button variant="quiet" onClick={() => mark(true)}>
              Feels right
            </Button>
            <Button variant="quiet" onClick={() => mark(false)}>
              Feels wrong
            </Button>
          </>
        ) : (
          !waiting && <Button onClick={() => setAttempt((n) => n + 1)}>Try again</Button>
        )}
      </div>
      {wrong.length > 0 && <p className={`mt-4 ${aside} no-underline`}>{`Wrong so far: ${wrong.join(", ")}`}</p>}
    </>
  );
}
