"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useRecords, useSession, useSettings } from "@/lib/data-provider";
import { staysHere } from "@/lib/coach/digest";
import { dayAndHour } from "@/lib/day";
import { Allow, ALLOW_TITLE } from "./allow";
import { NOT_CONNECTED, useGemini } from "./coach-provider";
import { Examples } from "./examples";
import { HiddenNames, useHiddenNames } from "./hidden-names";

type Hide = typeof import("@/lib/coach/hide");

/** What Google would get of his latest entry, made by the code that sends it. */
function Preview() {
  const { names, add } = useHiddenNames();
  const latest = useRecords("mood_checks").findLast((c) => c.note?.trim() && !staysHere(c))?.note;
  // Loaded on a tap: the lists of names are large, and opening a tab never asks the network for anything.
  const [code, setCode] = useState<Hide | null>(null);
  const [failed, setFailed] = useState(false);
  if (!latest) return null;
  if (!code)
    return (
      <div>
        <Button
          variant="quiet"
          onClick={async () => {
            setFailed(false);
            await import("@/lib/coach/hide").then(setCode, () => setFailed(true));
          }}
        >
          Show my latest entry as Google sees it
        </Button>
        {failed && <p role="alert" className="mt-2">Couldn&apos;t load it. Check your connection and try again.</p>}
      </div>
    );
  const text = code.hide([latest], names).texts[0];
  const words = text.replace(/\[[^\]]*\]/g, " ").match(/\p{L}[\p{L}\p{M}\p{N}'’]*/gu) ?? [];
  const unknown = [...new Set(words.filter((w) => w.length > 1 && !code.isOrdinary(w)))].slice(0, 12);
  return (
    <div>
      <h3 className="font-semibold">Your latest entry, as Google sees it</h3>
      <p className="mt-3 whitespace-pre-wrap break-words rounded-[20px] bg-soft px-5 py-4 leading-relaxed">{text}</p>
      {unknown.length > 0 && (
        <>
          <p className="mt-4 text-muted">The app doesn&apos;t know these words. Is one a name? Tap it to hide it.</p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {unknown.map((word) => (
              <button
                key={word}
                type="button"
                aria-label={`Hide ${word}`}
                onClick={() => add(word)}
                className="min-h-11 rounded-3xl bg-soft px-5 font-semibold transition-transform active:scale-[0.97]"
              >
                {word}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function GeminiSection() {
  const id = useId();
  const { status } = useSession();
  const { timeZone } = useSettings();
  const { state, answer, last, connected, paused } = useGemini();
  const [open, setOpen] = useState<"allow" | "examples" | null>(null);
  const close = () => setOpen(null);
  const lately = !connected
    ? NOT_CONNECTED
    : last?.ok
      ? `Last answered: ${dayAndHour(new Date(last.at), timeZone)}.`
      : "No answer the last time. The app used its own advice.";
  return (
    <section aria-labelledby={id} className="w-full max-w-xl">
      <h2 id={id} className="text-xl font-semibold">
        Gemini
      </h2>
      <p className="mt-1">
        {state === "yes"
          ? "Gemini reads what you write, with names hidden first. Google may use it, and people there may read it."
          : "Gemini reads nothing of yours."}
      </p>
      <p className="mt-1 text-[15px] text-muted">{lately}</p>
      {/* A change made before the saved data is open would be lost. */}
      <fieldset disabled={status !== "ready"} className="mt-4 flex min-w-0 flex-col items-start gap-6">
        <div className="flex flex-wrap gap-3">
          {state === "yes" ? (
            <Button variant="quiet" onClick={() => answer(false)}>
              Turn off
            </Button>
          ) : (
            <Button onClick={() => setOpen("allow")}>Let Gemini read my words</Button>
          )}
          {!paused && (
            <Button variant="quiet" onClick={() => setOpen("examples")}>
              Try an example
            </Button>
          )}
        </div>
        <HiddenNames />
        <Preview />
      </fieldset>
      <Dialog page open={open === "allow"} onClose={close} title={ALLOW_TITLE}>
        <Allow onAnswer={close} />
      </Dialog>
      <Dialog page open={open === "examples"} onClose={close} title="Try an example">
        <Examples />
      </Dialog>
    </section>
  );
}
