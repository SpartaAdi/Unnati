"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useAi } from "@/features/coach/coach-provider";
import { useAskAll } from "@/features/talk/use-told";
import { Moment } from "@/features/write/reply";
import { useCoach } from "@/features/write/use-coach";
import { lastScores } from "@/lib/coach/areas";
import type { PlanAnswer } from "@/lib/coach/asks";
import { planAsk } from "@/lib/coach/material";
import { isPattern, type Pattern, PATTERN_KEYS, PLAYBOOK } from "@/lib/coach/playbook";
import { bandLine, ownPlan, PILLAR_KEYS, PILLARS, type Scores, startSprint } from "@/lib/coach/sprint";
import { told, toldSoFar } from "@/lib/coach/talk";
import { likeliest, topPatterns } from "@/lib/coach/tally";
import { newest } from "@/lib/coach/week";
import { usePutDay, useRecords, useSettings, useStore } from "@/lib/data-provider";
import { eveningDate, type LocalDate } from "@/lib/day";
import { oneAtATime } from "@/lib/one-at-a-time";
import { clearSetup, readSetup, type SetupProgress, writeSetup } from "@/lib/store/setup";
import { PlanPage } from "./plan-page";

const MOST = 3;
/** A little longer than the longest answer may take. */
const PLAN_MS = 65_000;
const TITLES = { areas: "How is life now?", patterns: "What stays with you most?", plan: "Your 30 days" };

/** Two minutes: four sliders, then one plan from all he told. Only the plan is kept. */
export function Setup({ today, onDone }: { today: LocalDate; onDone(): void }) {
  const { all, put } = useStore();
  const putDay = usePutDay();
  const { timeZone } = useSettings();
  const { on, paused } = useAi();
  const ask = useAskAll();
  const { understand } = useCoach();
  const profiles = useRecords("profiles");
  const sprints = useRecords("sprints");
  const checks = useRecords("mood_checks");
  const cards = useRecords("daily_cards");
  const [day] = useState(() => eveningDate(new Date(), timeZone));
  const [now, setNow] = useState<SetupProgress>(() => {
    const last = lastScores(profiles);
    const half = readSetup(day);
    if (half && PILLAR_KEYS.every((key) => half.began[key] === last[key]))
      // He picked nothing himself yet, and by now an AI may answer.
      return half.patterns || half.plan ? half : { ...half, page: "areas" };
    return { page: "areas", scores: last, began: last, patterns: null, plan: null };
  });
  /** While the AI reads: until when, and what ends the wait. */
  const [wait, setWait] = useState<{ until: number; end(): void } | null>(null);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  // Unsafe words: help is open, and there is no advice today.
  const leave = useEffectEvent(onDone);
  useEffect(() => {
    if (paused) leave();
  }, [paused]);

  function go(next: SetupProgress) {
    setNow(next);
    writeSetup(day, next);
  }

  /** The AI's plan, or null: nobody answers, he has told nothing yet, it failed or took too long, or he did not wait. */
  async function asked(scores: Scores): Promise<PlanAnswer | null> {
    if (!on || !navigator.onLine) return null;
    const plan = await new Promise<PlanAnswer | null>((done) => {
      setWait({ until: Date.now() + PLAN_MS, end: () => done(null) });
      const told = JSON.stringify([scores, toldSoFar(all("talk"), all("app_settings")[0]?.memory)]);
      oneAtATime("plan", told, () => ask((from) => planAsk(from, today, scores))).then((got) => {
        // Also when it comes late and he has gone on: help is open then.
        if (got?.danger) clearSetup();
        done(got && !got.danger ? got.answer : null);
      }, () => done(null));
    });
    if (here.current) setWait(null);
    return plan;
  }

  async function scored() {
    if (now.plan) return go({ ...now, page: "plan" });
    const plan = now.patterns ? null : await asked(now.scores);
    if (here.current) go({ ...now, plan, page: plan ? "plan" : "patterns" });
  }

  async function start(plan: PlanAnswer) {
    for (const old of sprints) if (old.status === "active") await put("sprints", { id: old.id, status: "archived" });
    await put("profiles", { version: profiles.length + 1, pillar_scores: now.scores, patterns: plan.plans.map((p) => p.pattern) });
    await put("sprints", startSprint({ plan, today, number: sprints.length + 1 }));
    await putDay("daily_cards", today, { focus: plan.focus, practice: plan.practice, practice_done: null });
    clearSetup();
    onDone();
  }

  /** The likeliest first: from what he told, then from what has come up lately. */
  function likely(): Pattern[] {
    const texts = [...told(all("talk")).list.map((t) => t.answer).reverse(), all("app_settings")[0]?.memory ?? ""];
    const said = likeliest(texts, (text) => understand(text, "tough").pattern);
    const lately = topPatterns(checks, today, 30).filter((p) => p.weight > 0).map((p) => p.pattern);
    const before = lately.length ? lately : (newest(profiles, "patterns") ?? []);
    return [...new Set([...said, ...before].filter(isPattern))].slice(0, MOST);
  }

  const { page, scores } = now;
  return (
    <Dialog page open onClose={onDone} title={wait ? "One moment" : TITLES[page]}>
      {wait ? (
        <Moment waiting until={wait.until} onGiveUp={wait.end}>
          Reading all you told me. This can take half a minute.
        </Moment>
      ) : page === "areas" ? (
        <Sliders
          scores={scores}
          onChange={(changed) => go({ ...now, scores: changed, plan: null, patterns: null })}
          onNext={scored}
        />
      ) : page === "patterns" || !now.plan ? (
        <PatternPage
          first={now.patterns ?? likely()}
          onNext={(patterns) => go({ ...now, patterns, plan: ownPlan({ scores, patterns, cards, today }), page: "plan" })}
          onBack={() => go({ ...now, patterns: null, page: "areas" })}
        />
      ) : (
        <PlanPage
          plan={now.plan}
          onChange={(plan) => go({ ...now, plan })}
          onStart={start}
          onBack={() => go({ ...now, page: now.patterns ? "patterns" : "areas" })}
        />
      )}
    </Dialog>
  );
}

export function Sliders({ scores, action = "Next", children, onChange, onNext }: {
  scores: Scores;
  action?: string;
  /** Something more to answer, before the button. */
  children?: React.ReactNode;
  onChange(scores: Scores): void;
  onNext(): void;
}) {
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
              onChange={(event) => onChange({ ...scores, [key]: Number(event.target.value) })}
              className="mt-1 h-11 w-full accent-action"
            />
            <p id={`line-${key}`} className="text-muted">
              {bandLine(key, scores[key])}
            </p>
          </div>
        ))}
        {children}
      </div>
      <Button className="mt-8" onClick={onNext}>
        {action}
      </Button>
    </>
  );
}

/** Only without an AI: he picks what it would have read from his answers. */
function PatternPage({ first, onNext, onBack }: { first: Pattern[]; onNext(patterns: Pattern[]): void; onBack(): void }) {
  const [patterns, setPatterns] = useState(first);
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
        <Button disabled={!patterns.length} onClick={() => onNext(patterns)}>
          Next
        </Button>
        <Button variant="quiet" onClick={onBack}>
          Back
        </Button>
      </div>
    </>
  );
}
