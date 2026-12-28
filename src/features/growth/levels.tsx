"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useWrite } from "@/features/write/write-provider";
import { aside } from "@/features/write/views";
import { ABILITIES, type AbilityNow, inWeeks, type Level, levelText, NEEDED, TOP } from "@/lib/coach/abilities";
import { pageDay } from "@/lib/coach/journal";
import { useRecords, useSettings, useStore } from "@/lib/data-provider";
import type { LocalDate } from "@/lib/day";
import type { RecordOf } from "@/lib/records";
import { Ladder, Steps } from "./ladder";
import { Section } from "./section";
import { useLevels } from "./use-levels";

/** What the next level still needs, or that this one needs care. A break is never mentioned. */
function next({ ability, level, steps, needsCare }: AbilityNow): string {
  if (needsCare) return "Needs care";
  if (level === TOP) return "The top level";
  const weeks = inWeeks(ability, (level + 1) as Level);
  return `${steps} of ${NEEDED} ${weeks ? "weeks" : "days"} for level ${level + 1}`;
}

/** Where he stands with each ability, the two in focus first. Nothing before his first plan. */
export function MyLevels({ today }: { today: LocalDate }) {
  const all = useLevels();
  const [open, setOpen] = useState<AbilityNow["ability"] | null>(null);
  const one = all.find((a) => a.ability === open);
  if (!all.length) return null;
  return (
    <Section title="My levels">
      <ul>
        {all.map((a) => (
          <li key={a.ability} className="border-b border-soft last:border-b-0">
            <button type="button" onClick={() => setOpen(a.ability)} className="w-full py-4 text-left">
              <span className="flex items-baseline justify-between gap-4">
                <span className="font-semibold">{ABILITIES[a.ability].name}</span>
                <span className="shrink-0 text-[15px] text-muted">{`Level ${a.level}`}</span>
              </span>
              <Steps level={a.level} className="mt-2" />
              <span className="mt-2 block leading-snug">{levelText(a.ability, a.level)}</span>
              <span className="block text-[15px] text-muted">{[a.focus && "In my 30 days", next(a)].filter(Boolean).join(". ")}</span>
            </button>
          </li>
        ))}
      </ul>
      <Dialog page reading open={!!one} onClose={() => setOpen(null)} title={one ? ABILITIES[one.ability].name : ""}>
        {one && <One key={one.ability} of={one} today={today} />}
      </Dialog>
    </Section>
  );
}

function One({ of, today }: { of: AbilityNow; today: LocalDate }) {
  const { ability, level, moments } = of;
  const { put } = useStore();
  const { change } = useSettings();
  const { open: openBox } = useWrite();
  const had = useRecords("app_settings")[0]?.abilities;
  const [setting, setSetting] = useState(false);
  const [undo, setUndo] = useState<RecordOf<"proofs"> | null>(null);
  const [more, setMore] = useState(false);
  const FEW = 5;
  return (
    <>
      <p className="text-muted">{ABILITIES[ability].what}</p>
      {setting ? (
        <div className="mt-5">
          <p className="mb-3 font-semibold">Which line fits you today?</p>
          <Ladder
            ability={ability}
            value={level}
            onPick={async (picked) => {
              // From today on, his own days count anew towards the next one.
              if (picked !== level) await change({ abilities: { ...had, [ability]: { level: picked, since: today } } });
              setSetting(false);
            }}
          />
          <button type="button" onClick={() => setSetting(false)} className={`mt-2 ${aside}`}>
            Leave it
          </button>
        </div>
      ) : (
        <>
          <ol className="mt-5 flex flex-col gap-1">
            {ABILITIES[ability].levels.map((line, i) => (
              <li
                key={line}
                aria-current={i + 1 === level || undefined}
                className={`flex gap-3 rounded-[20px] px-4 py-2.5 leading-snug ${i + 1 === level ? "bg-soft font-semibold" : i + 1 > level ? "text-muted" : ""}`}
              >
                <span className="w-3 shrink-0 text-center tabular-nums">{i + 1}</span>
                <span>{line}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4">{`${next(of)}.`}</p>
          <button type="button" onClick={() => setSetting(true)} className={aside}>
            Set it myself
          </button>
        </>
      )}
      {undo && (
        <p role="status" className="mt-6 flex items-center justify-between gap-4 rounded-[20px] bg-soft py-1 pr-2 pl-5">
          That one doesn&apos;t count any more.
          <button
            type="button"
            onClick={() => {
              void put("proofs", { id: undo.id, mine: undo.mine });
              setUndo(null);
            }}
            className="min-h-11 px-3 font-semibold"
          >
            Undo
          </button>
        </p>
      )}
      <section aria-labelledby="moments" className="mt-7 border-t border-line pt-6">
        <h3 id="moments" className="text-xl font-semibold">
          Moments that show it
        </h3>
        {moments.length === 0 && (
          <p className="mt-2 text-muted">None yet. They come from what you write, when the day is closed.</p>
        )}
        <ul>
          {moments.slice(0, more ? undefined : FEW).map(({ proof, entry }) => (
            <li key={proof.id} className="border-b border-soft py-3 last:border-b-0">
              <button type="button" onClick={() => openBox({ kind: "entry", id: entry.id })} className="block w-full text-left">
                <span className="block text-[15px] text-muted">{`${pageDay(entry.local_date, today)}. Shows level ${proof.level}`}</span>
                <span className="mt-1 line-clamp-4 whitespace-pre-wrap break-words font-his">{entry.note}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setUndo(proof);
                  void put("proofs", { id: proof.id, mine: false });
                }}
                className={aside}
              >
                No, that wasn&apos;t it
              </button>
            </li>
          ))}
        </ul>
        {!more && moments.length > FEW && (
          <Button variant="quiet" className="mt-3" onClick={() => setMore(true)}>
            {`Show all ${moments.length}`}
          </Button>
        )}
      </section>
    </>
  );
}
