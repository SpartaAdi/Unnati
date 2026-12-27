"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useAi } from "@/features/coach/coach-provider";
import { Pair, useProofs } from "@/features/write/proof";
import { useWrite } from "@/features/write/write-provider";
import { proofLine } from "@/lib/coach/proof";
import { useRecords, useSettings, useStore } from "@/lib/data-provider";
import { dateLabel, localDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";
import { isMeeting, linkedTo } from "@/lib/situations";
import { Section } from "./section";

type Situation = RecordOf<"situations">;
const FEW = 3;
const CAME = { no: "No", partly: "Partly", yes: "Yes" };
const TITLE = "What I feared, what happened";

/** The day he answered, which is also their order. */
function useAnswered() {
  const { timeZone } = useSettings();
  return (s: Situation) => `${dateLabel(localDate(new Date(s.closed_at!), timeZone))}. As feared: ${CAME[s.came_true!]}`;
}

/** Every fear next to what happened. Nothing before the first answer, and nothing on a day with a private entry. */
export function Fears() {
  const all = useProofs();
  const { paused } = useAi();
  const answered = useAnswered();
  const [more, setMore] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  if (paused || !all.length) return null;
  const one = all.find((s) => s.id === openId);
  const close = () => setOpenId(null);
  return (
    <Section title={TITLE}>
      <p className="text-muted">{proofLine(all)}</p>
      <ul>
        {all.slice(0, more ? undefined : FEW).map((s) => (
          <li key={s.id} className="border-b border-soft last:border-b-0">
            <button type="button" onClick={() => setOpenId(s.id)} className="min-h-14 w-full py-3 text-left">
              <span className="line-clamp-2 break-words font-his text-muted">{s.feared}</span>
              {s.outcome?.trim() && <span className="line-clamp-2 break-words font-his">{s.outcome}</span>}
              <span className="block text-[15px] text-muted">{answered(s)}</span>
            </button>
          </li>
        ))}
      </ul>
      {!more && all.length > FEW && (
        <button type="button" onClick={() => setMore(true)} className="mt-2 min-h-11 font-semibold text-muted">
          {`Show all ${all.length}`}
        </button>
      )}
      <Dialog page open={!!one} onClose={close} title={TITLE}>
        {one && <One key={one.id} of={one} onDone={close} />}
      </Dialog>
    </Section>
  );
}

/** In full. It is deleted with its entry, or here if it was a meeting, which has none. */
function One({ of, onDone }: { of: Situation; onDone(): void }) {
  const answered = useAnswered();
  const { open } = useWrite();
  return (
    <>
      <Pair of={of} />
      <p className="mt-4 text-[15px] text-muted">{`${isMeeting(of) ? "Before a meeting. " : ""}${answered(of)}`}</p>
      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-soft pt-5">
        {isMeeting(of) ? (
          <DeleteMeeting id={of.id} onDone={onDone} />
        ) : (
          <Button
            variant="quiet"
            onClick={() => {
              onDone();
              open({ kind: "entry", id: of.mood_check_id! });
            }}
          >
            Open the entry
          </Button>
        )}
      </div>
    </>
  );
}

function DeleteMeeting({ id, onDone }: { id: string; onDone(): void }) {
  const { remove } = useStore();
  const linked = linkedTo(id, { situations: [], wins: useRecords("wins"), activities: [] });
  const [sure, setSure] = useState(false);
  return (
    <>
      {sure && (
        <p className="w-full font-semibold">
          {`Delete this for good?${linked.length ? " The win you kept from it goes too." : ""}`}
        </p>
      )}
      <Button
        variant="quiet"
        onClick={async () => {
          if (!sure) return setSure(true);
          for (const win of linked) await remove(win.table, win.id);
          await remove("situations", id);
          onDone();
        }}
      >
        Delete
      </Button>
      {sure && (
        <Button variant="quiet" onClick={() => setSure(false)}>
          Keep it
        </Button>
      )}
    </>
  );
}
