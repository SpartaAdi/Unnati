"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Chips } from "@/components/ui/chips";
import { Dialog } from "@/components/ui/dialog";
import { LongText } from "@/components/ui/long-text";
import { PILLAR_KEYS, PILLARS } from "@/lib/coach/sprint";
import { newest } from "@/lib/coach/week";
import { usePutDay, useRecords, useSettings } from "@/lib/data-provider";
import { addDays, eveningDate } from "@/lib/day";
import type { Pillar } from "@/lib/records";
import { useNow } from "@/lib/use-now";

/** What makes him sure in one area, said again for the area of his plan. Only the last sentence is saved, as his focus. */
export function BorrowConfidence({ pillar, onDone }: { pillar: Pillar; onDone(): void }) {
  const now = useNow();
  const { timeZone } = useSettings();
  const evenings = useRecords("evenings");
  const scores = newest(useRecords("profiles"), "pillar_scores");
  const putDay = usePutDay();
  const others = PILLAR_KEYS.filter((key) => key !== pillar);
  const [strong, setStrong] = useState<Pillar>(() =>
    others.reduce((best, key) => ((scores?.[key] ?? 0) > (scores?.[best] ?? 0) ? key : best)),
  );
  const [there, setThere] = useState<string | null>(null);
  const day = now && eveningDate(now, timeZone);
  const closed = evenings.some((e) => e.local_date === day);
  const here = PILLARS[pillar].name;
  return (
    <Dialog page open onClose={onDone} title="Borrow confidence">
      {there === null ? (
        <>
          <Chips
            label="Where am I sure of myself?"
            options={others.map((key) => [key, PILLARS[key].name] as const)}
            value={strong}
            onPick={(key) => setStrong(key as Pillar)}
          />
          <div className="mt-6">
            <LongText
              key="there"
              draftKey="confidence-there"
              label={`What do I do in ${PILLARS[strong].name} that makes it work?`}
              hint="For example: I prepare. I ask first. I show up even when I'm tired."
              onSubmit={async (text) => setThere(text)}
              submitLabel="Next"
            />
          </div>
        </>
      ) : (
        <>
          <p className="text-muted">{`In ${PILLARS[strong].name}`}</p>
          <p className="mt-1 mb-6 whitespace-pre-wrap break-words">{there}</p>
          <LongText
            key="here"
            draftKey="confidence-here"
            label={`How do I do the same in ${here}?`}
            hint="One sentence, small enough for one day."
            max={300}
            buttons={({ submit, empty, tooLong }) => (
              <Button
                disabled={empty || tooLong || !day}
                onClick={() =>
                  submit(async (focus) => {
                    await putDay("daily_cards", closed ? addDays(day!, 1) : day!, { focus });
                    onDone();
                  })
                }
              >
                {closed ? "Make it my focus for tomorrow" : "Make it my focus"}
              </Button>
            )}
          />
        </>
      )}
    </Dialog>
  );
}
