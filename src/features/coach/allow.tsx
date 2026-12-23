"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { aside } from "@/features/write/views";
import { useGemini } from "./coach-provider";
import { Examples } from "./examples";
import { HiddenNames } from "./hidden-names";

export const ALLOW_TITLE = "Let Gemini read my words?";

/** Asked once, before anything of his is sent. It says plainly what he agrees to. */
export function Allow({ onAnswer }: { onAnswer(yes: boolean): void }) {
  const { answer, paused } = useGemini();
  const [trying, setTrying] = useState(false);
  const say = async (yes: boolean) => {
    // An answer that can't be saved must not keep him from writing. Nothing is sent, and he is asked again.
    const saved = await answer(yes).then(
      () => true,
      () => false,
    );
    onAnswer(yes && saved);
  };
  if (trying)
    return (
      <>
        <Examples />
        <button type="button" onClick={() => setTrying(false)} className={`mt-6 ${aside}`}>
          Back
        </button>
      </>
    );
  return (
    <>
      <div className="flex flex-col gap-3 text-[17px] leading-snug">
        <p>It can then reply to what really happened, and learn what keeps coming up.</p>
        <p>It runs on Google&apos;s free plan. Google may use the text, and people there may read it.</p>
        <p>
          Names, numbers and amounts are hidden first. A story can still be recognised. What was sent can&apos;t be called
          back.
        </p>
      </div>
      <div className="mt-6">
        <HiddenNames />
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button onClick={() => say(true)}>Yes</Button>
        <Button variant="quiet" onClick={() => say(false)}>
          No, keep them here
        </Button>
      </div>
      {!paused && (
        <button type="button" onClick={() => setTrying(true)} className={`mt-4 ${aside}`}>
          Try an example first
        </button>
      )}
    </>
  );
}
