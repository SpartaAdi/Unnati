"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Line } from "@/components/ui/line";
import { LongText } from "@/components/ui/long-text";
import { useAi } from "@/features/coach/coach-provider";
import { useMaterial } from "@/features/coach/use-ask-days";
import type { MessageAnswer } from "@/lib/coach/asks";
import { messageAsk } from "@/lib/coach/material";
import { useSettings } from "@/lib/data-provider";
import { localDate } from "@/lib/day";
import { useHelp } from "@/lib/help-context";
import { clearDraft } from "@/lib/store/drafts";
import { Moment } from "./reply";

const WAIT_MS = 25_000;
const DRAFT = "before-i-say";

type Now =
  | { at: "asking"; until: number }
  /** Null: nobody answered, so the app's own three lines have to do. */
  | { at: "told"; answer: MessageAnswer | null };

/** How his words may sound to the other person. This is no entry: `draftKey` is the only place where they are. */
export function useHowItSounds(draftKey: string) {
  const { on, ask } = useAi();
  const { timeZone } = useSettings();
  const material = useMaterial();
  const help = useHelp();
  const [heard, setHeard] = useState<Now | null>(null);
  /** The question he still waits for. */
  const turn = useRef(0);
  useEffect(() => () => void turn.current++, []);
  return {
    heard,
    look(text: string) {
      const mine = ++turn.current;
      const tell = (answer: MessageAnswer | null) => mine === turn.current && setHeard({ at: "told", answer });
      const made = on && navigator.onLine ? messageAsk(text, material(), localDate(new Date(), timeZone)) : null;
      if (!made) return tell(null);
      setHeard({ at: "asking", until: Date.now() + WAIT_MS });
      void ask(made.ask, () => mine === turn.current && material().reads).then((answer) => {
        if (!answer || !("danger" in answer)) return tell(answer);
        // They become a private entry, and are nowhere else then.
        void help
          .keep(text)
          .then(() => clearDraft(draftKey))
          .catch(() => help.show())
          .finally(() => mine === turn.current && setHeard(null));
      });
    },
    giveUp() {
      turn.current++;
      setHeard({ at: "told", answer: null });
    },
    clear() {
      turn.current++;
      setHeard(null);
    },
  };
}

/** For when nobody answers. */
const OWN = [
  "Read it as if someone had sent it to you.",
  "Take out \"always\", \"never\" and \"why didn't you\".",
  "Say what you need in one sentence, and stop there.",
];

/** The other side, how it may sound, and a calm start. */
function Sounds({ answer }: { answer: MessageAnswer | null }) {
  if (!answer)
    return (
      <ul className="flex list-disc flex-col gap-2 pl-5 text-[17px] leading-snug">
        {OWN.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    );
  const { side, sounds, first, calmer } = answer;
  return (
    <>
      <dl className="flex flex-col gap-4 text-[17px] leading-snug">
        <Line name="Their side">{side}</Line>
        <Line name="How it sounds">{sounds}</Line>
        <Line name="To begin">
          <strong className="font-semibold">{first}</strong>
        </Line>
      </dl>
      {calmer ? (
        <section aria-label="A calmer version" className="mt-6">
          <p className="font-semibold">Calmer</p>
          <p className="mt-2 whitespace-pre-wrap break-words rounded-[20px] bg-soft px-5 py-4 text-[17px]">{calmer}</p>
        </section>
      ) : (
        calmer === "" && <p className="mt-6">You can say it as it is.</p>
      )}
    </>
  );
}

export function Copy({ text }: { text: string }) {
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  return (
    <>
      <Button
        variant="quiet"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setCopied("yes");
          } catch {
            setCopied("no");
          }
        }}
      >
        Copy
      </Button>
      <span role="status" className="self-center">
        {copied === "yes" ? "Copied" : copied === "no" ? "Hold the text to copy it." : ""}
      </span>
    </>
  );
}

type HowItSounds = ReturnType<typeof useHowItSounds>;
/** What comes in the place of the box: a short wait, then the answer. */
export function Heard({ sounds: { heard, giveUp }, children }: { sounds: HowItSounds; children: (answer: MessageAnswer | null) => React.ReactNode }) {
  if (!heard) return null;
  if (heard.at === "asking")
    return (
      <Moment waiting until={heard.until} onGiveUp={giveUp}>
        Reading it from the other side.
      </Moment>
    );
  return (
    <>
      <Sounds answer={heard.answer} />
      <div className="mt-6 flex flex-wrap gap-3">{children(heard.answer)}</div>
    </>
  );
}

/** Before a hard talk, or a message he is about to send. What he types stays on this device until he is done. */
export function BeforeISay({ onDone }: { onDone(): void }) {
  const sounds = useHowItSounds(DRAFT);
  if (!sounds.heard)
    return (
      <LongText
        draftKey={DRAFT}
        label="What do you want to say or send?"
        hint="Paste a message, or say it in your own words. It never becomes an entry."
        buttons={({ look, empty, tooLong }) => (
          <Button disabled={empty || tooLong} onClick={() => look(sounds.look)}>
            How does it sound?
          </Button>
        )}
      />
    );
  return (
    <Heard sounds={sounds}>
      {(answer) => (
        <>
          <Button
            onClick={() => {
              clearDraft(DRAFT);
              onDone();
            }}
          >
            Done
          </Button>
          {answer?.calmer && <Copy text={answer.calmer} />}
          <Button variant="quiet" onClick={sounds.clear}>
            Change it
          </Button>
        </>
      )}
    </Heard>
  );
}
