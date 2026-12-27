"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { LongText, ROOM_ABOUT_HIM } from "@/components/ui/long-text";
import { speedAsk } from "@/lib/coach/material";
import { AI_NAME, type Who } from "@/lib/coach/who";
import { useTold } from "@/features/talk/use-told";
import { useRecords, useSettings } from "@/lib/data-provider";
import { localDate } from "@/lib/day";
import { reader, useAi } from "./coach-provider";
import { useAskDays, useMaterial } from "./use-ask-days";

const nameOf = (who: Who) => (who === "nobody" ? "Claude" : AI_NAME[who]);
export const speedLabel = (who: Who) => `Bring ${nameOf(who)} up to speed`;

/**
 * The one who answers now reads everything the app knows and says back what it understood. What he corrects goes
 * along with every request from then on, whoever answers. Neither AI remembers anything: this shows him that it knows.
 */
export function SpeedDialog({ open, onClose }: { open: boolean; onClose(): void }) {
  const { who, seen } = useAi();
  return (
    <Dialog page reading open={open} onClose={onClose} title={speedLabel(reader(who, seen))}>
      <Speed onClose={onClose} />
    </Dialog>
  );
}

function Speed({ onClose }: { onClose(): void }) {
  const { who, paused, seen } = useAi();
  const { timeZone } = useSettings();
  const { saveAbout } = useTold();
  const memory = useRecords("app_settings")[0]?.memory ?? "";
  const askDays = useAskDays();
  const material = useMaterial();
  const [round, setRound] = useState(0);
  const [got, setGot] = useState<{ round: number; lines: string[] | null } | null>(null);
  const today = () => localDate(new Date(), timeZone);

  const ask = useEffectEvent(() => askDays((all) => speedAsk(all, today())));
  useEffect(() => {
    let left = false;
    void ask().then(
      (now) => !left && setGot({ round, lines: now?.answer.understood ?? null }),
      () => !left && setGot({ round, lines: null }),
    );
    return () => {
      left = true;
    };
  }, [round]);

  const name = nameOf(reader(who, seen));
  if (got?.round !== round)
    return (
      <p role="status" className="text-lg text-muted">
        {`${name} is reading all you told the app. This can take half a minute.`}
      </p>
    );
  const empty = !got.lines && !speedAsk(material(), today());
  return (
    <>
      <div aria-live="polite">
        {got.lines ? (
          <>
            <p className="font-semibold">{`What ${name} understood`}</p>
            <ul className="mt-3 flex flex-col gap-3">
              {got.lines.map((line) => (
                <li key={line} className="break-words">
                  {line}
                </li>
              ))}
            </ul>
            {/* Six sentences can't hold everything, and what is not in them is not lost. */}
            {memory && <p className="mt-4 text-[15px] text-muted">{`A short check. ${name} always gets your full text.`}</p>}
          </>
        ) : empty ? (
          <p>The app knows too little about you yet. Tell it here, as much as you like.</p>
        ) : (
          <>
            <p>{`No answer this time. Nothing is lost: ${name} gets all of it with every request.`}</p>
            {!paused && (
              <Button variant="quiet" className="mt-4" onClick={() => setRound(round + 1)}>
                Try again
              </Button>
            )}
          </>
        )}
      </div>
      <div className="mt-8 border-t border-line pt-6">
        <LongText
          draftKey="memory"
          initialText={memory}
          max={ROOM_ABOUT_HIM}
          label={got.lines ? "Is something wrong or missing?" : "About you"}
          hint="Your own words. They go along with every request, whoever answers."
          buttons={({ submit, empty: nothing, tooLong }) => (
            <div className="flex flex-wrap gap-3">
              <Button
                disabled={tooLong || (nothing && !memory)}
                onClick={() =>
                  submit(async (text) => {
                    if (text === memory) return onClose();
                    await saveAbout(text);
                    // It reads once more, so that he sees whether it is right now.
                    setRound((n) => n + 1);
                  })
                }
              >
                Save
              </Button>
              <Button variant="quiet" onClick={onClose}>
                {got.lines ? "That's right" : "Later"}
              </Button>
            </div>
          )}
        />
      </div>
    </>
  );
}
