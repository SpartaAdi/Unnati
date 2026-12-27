"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Paused } from "@/features/help/help-provider";
import { helpOwed } from "@/lib/coach/meter";
import { BLANK } from "@/lib/coach/replies";
import { OPEN_PAGE, setAside, talkNow } from "@/lib/coach/talk";
import { useFixedId, useRecords, useSettings, useStore } from "@/lib/data-provider";
import { useNow } from "@/lib/use-now";

const LOOK_MS = 300;

/**
 * After the help page: were the hard words from the talk about something long over? Only he can say, and only on
 * the same day. Until then they stay what they are, a private entry, also when he closes the app right here.
 */
export function PastOrNow({ onSafe }: { onSafe(): void }) {
  const now = useNow();
  const { timeZone } = useSettings();
  const checks = useRecords("mood_checks");
  const rows = useRecords("talk");
  const { put, remove } = useStore();
  const fixedId = useFixedId();
  const [view, setView] = useState<"ask" | "now" | null>(null);
  /** He closed the question about these. It comes back with the next start of the app. */
  const [later, setLater] = useState<string[]>([]);
  const found = (now ? setAside(checks, rows, now, timeZone) : []).filter((c) => !later.includes(c.id));
  const waits = found.length > 0 && view === null;

  // Help comes first, and nothing opens while he is in the middle of something.
  const look = useEffectEvent(() => {
    if (document.visibilityState === "visible" && !helpOwed() && !document.querySelector("dialog[open]")) setView("ask");
  });
  useEffect(() => {
    if (!waits) return;
    const timer = setInterval(look, LOOK_MS);
    return () => clearInterval(timer);
  }, [waits]);

  async function past() {
    let n = talkNow(rows, undefined).asked;
    for (const { id, note, review } of found) {
      // The open page can be longer than one answer.
      const own = review!.talk === OPEN_PAGE && { kind: "first" as const, n: ++n, question: "Tell me about yourself" };
      await put("talk", { id: own ? await fixedId("talk", `first:${id}`) : review!.talk!, ...own, answer: note, past: true });
      await remove("mood_checks", id);
    }
    setView(null);
    onSafe();
  }
  async function itIsNow() {
    setView("now");
    for (const { id, review } of found) {
      const rest = { ...BLANK, ...review };
      delete rest.talk;
      await put("mood_checks", { id, review: rest });
    }
  }

  return (
    <Dialog
      open={view === "ask" || view === "now"}
      onClose={() => {
        setView(null);
        setLater((ids) => [...ids, ...found.map((c) => c.id)]);
      }}
      title={view === "now" ? "The talk can wait." : "Is this from the past, or is it now?"}
    >
      {view === "now" ? (
        <Paused />
      ) : (
        <>
          <p>What you wrote is a private entry now. Nobody reads it.</p>
          <p className="mt-2 text-muted">If it is long over, it can be your answer after all, and the talk goes on.</p>
          <div className="mt-6 flex flex-col items-start gap-3">
            <Button onClick={past}>From the past, and I&apos;m safe</Button>
            <Button variant="quiet" onClick={itIsNow}>
              It&apos;s now
            </Button>
          </div>
        </>
      )}
    </Dialog>
  );
}
