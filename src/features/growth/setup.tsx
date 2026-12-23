"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Chips } from "@/components/ui/chips";
import { Dialog } from "@/components/ui/dialog";
import { LongText } from "@/components/ui/long-text";
import { isPattern, type Pattern, PATTERN_KEYS, PLAYBOOK } from "@/lib/coach/playbook";
import { bandLine, firstPillar, PILLAR_KEYS, PILLARS, type Scores, startSprint } from "@/lib/coach/sprint";
import { topPatterns } from "@/lib/coach/tally";
import { useRecords, useStore } from "@/lib/data-provider";
import type { LocalDate } from "@/lib/day";
import type { Pillar } from "@/lib/records";

const MOST = 3;
const TITLES = ["How is life now?", "What stays with you most?", "Your 30 days"];
const MIDDLE: Scores = { health: 5, relationships: 5, career: 5, money: 5 };

/** One minute: four sliders, up to three patterns, one result. The plan is written on the device. */
export function Setup({ today, onDone }: { today: LocalDate; onDone(): void }) {
  const [step, setStep] = useState(0);
  return (
    <Dialog page open onClose={onDone} title={TITLES[step]}>
      <Steps step={step} onStep={setStep} today={today} onDone={onDone} />
    </Dialog>
  );
}

function Steps({
  step,
  onStep,
  today,
  onDone,
}: {
  step: number;
  onStep(step: number): void;
  today: LocalDate;
  onDone(): void;
}) {
  const { put } = useStore();
  const profiles = useRecords("profiles");
  const sprints = useRecords("sprints");
  const checks = useRecords("mood_checks");
  const [scores, setScores] = useState<Scores>(() => ({ ...MIDDLE, ...profiles.at(-1)?.pillar_scores }));
  // What has come up lately is already picked. He can change it.
  const [patterns, setPatterns] = useState<Pattern[]>(() => {
    const lately = topPatterns(checks, today, 30).filter((p) => p.weight > 0).map((p) => p.pattern);
    return (lately.length ? lately : (profiles.at(-1)?.patterns ?? []).filter(isPattern)).slice(0, MOST);
  });
  const [chosen, setChosen] = useState<Pillar | null>(null);
  const pillar = chosen ?? firstPillar(scores);

  async function start(result: string) {
    for (const old of sprints) if (old.status === "active") await put("sprints", { id: old.id, status: "archived" });
    await put("profiles", { version: profiles.length + 1, pillar_scores: scores, patterns });
    await put("sprints", startSprint({ pillar, patterns, result, today, number: sprints.length + 1 }));
    onDone();
  }

  if (step === 0) {
    return (
      <>
        <div className="flex flex-col gap-7">
          {PILLAR_KEYS.map((key) => (
            <div key={key}>
              <div className="flex items-baseline justify-between">
                <label htmlFor={`score-${key}`} className="font-semibold">
                  {PILLARS[key].name}
                </label>
                <span className="text-lg font-semibold tabular-nums">{scores[key]}</span>
              </div>
              <input
                id={`score-${key}`}
                type="range"
                min={0}
                max={10}
                step={1}
                value={scores[key]}
                aria-describedby={`line-${key}`}
                onChange={(event) => setScores({ ...scores, [key]: Number(event.target.value) })}
                className="mt-1 h-11 w-full accent-action"
              />
              <p id={`line-${key}`} className="text-muted">
                {bandLine(key, scores[key])}
              </p>
            </div>
          ))}
        </div>
        <Button className="mt-8" onClick={() => onStep(1)}>
          Next
        </Button>
      </>
    );
  }

  if (step === 1) {
    return (
      <>
        <p className="mb-5 text-muted">Pick up to three.</p>
        <div role="group" aria-label="What stays with you most" className="flex flex-wrap gap-2.5">
          {PATTERN_KEYS.map((key) => {
            const on = patterns.includes(key);
            return (
              <button
                key={key}
                type="button"
                aria-pressed={on}
                disabled={!on && patterns.length >= MOST}
                onClick={() => setPatterns(on ? patterns.filter((p) => p !== key) : [...patterns, key])}
                className="min-h-11 rounded-3xl bg-soft px-5 font-semibold transition-transform active:scale-[0.97] disabled:opacity-45 aria-pressed:bg-action aria-pressed:text-on-action"
              >
                {PLAYBOOK[key].name}
              </button>
            );
          })}
        </div>
        <div className="mt-8 flex gap-3">
          <Button disabled={!patterns.length} onClick={() => onStep(2)}>
            Next
          </Button>
          <Button variant="quiet" onClick={() => onStep(0)}>
            Back
          </Button>
        </div>
      </>
    );
  }

  return (
    <>
      <Chips<Pillar>
        label="One area for 30 days"
        options={PILLAR_KEYS.map((key) => [key, PILLARS[key].name] as const)}
        value={pillar}
        onPick={setChosen}
      />
      <div className="mt-8">
        <LongText
          key={pillar}
          draftKey={`result-${pillar}`}
          initialText={PILLARS[pillar].result}
          label="In 30 days"
          max={300}
          buttons={({ submit, empty, tooLong }) => (
            <div className="flex gap-3">
              <Button disabled={empty || tooLong} onClick={() => submit(start)}>
                Start
              </Button>
              <Button variant="quiet" onClick={() => onStep(1)}>
                Back
              </Button>
            </div>
          )}
        />
      </div>
    </>
  );
}
