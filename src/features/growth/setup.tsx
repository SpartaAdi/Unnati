"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useAi } from "@/features/coach/coach-provider";
import { HOW_I_SEE_MYSELF, laterToday, Statements } from "@/features/talk/statements";
import { useAskAll } from "@/features/talk/use-told";
import { Moment } from "@/features/write/reply";
import { useCoach } from "@/features/write/use-coach";
import { IN_FOCUS } from "@/lib/coach/abilities";
import { lastScores } from "@/lib/coach/areas";
import type { MonthAnswer } from "@/lib/coach/asks";
import { monthAsk } from "@/lib/coach/material";
import { isPattern, type Pattern, PATTERN_KEYS, PLAYBOOK } from "@/lib/coach/playbook";
import { type FirstLevels, ownPlan, PILLAR_KEYS, type Scores, startSprint, withHis, withLevels } from "@/lib/coach/sprint";
import { told, toldSoFar } from "@/lib/coach/talk";
import { likeliest, topPatterns } from "@/lib/coach/tally";
import { openRound, traitsDue } from "@/lib/coach/traits";
import { newest } from "@/lib/coach/week";
import { usePutDay, useRecords, useSettings, useStore } from "@/lib/data-provider";
import { addDays, eveningDate, type LocalDate, localMinutes } from "@/lib/day";
import { oneAtATime } from "@/lib/one-at-a-time";
import { EVENING_SLOT } from "@/lib/reminders/slots";
import { clearSetup, readSetup, type SetupProgress, writeSetup } from "@/lib/store/setup";
import { LevelsPage } from "./levels-page";
import { PlanPage } from "./plan-page";
import { LIFE_NOW, Sliders } from "./sliders";
import { useLevels } from "./use-levels";

const MOST = 3;
/** A little longer than the longest answer may take. */
const PLAN_MS = 95_000;
const TITLES = { areas: LIFE_NOW, patterns: "What stays with you most?", levels: "Where you stand", plan: "Your 30 days" };
const NOTHING_SET = { patterns: null, plan: null, levels: {}, focus: [], goals: [] };

/** A few minutes: how he sees himself if that is due, four sliders, where he stands, and one plan from all he told. */
export function Setup({ today, onDone }: { today: LocalDate; onDone(): void }) {
  const { all, put } = useStore();
  const putDay = usePutDay();
  const { timeZone, times, change } = useSettings();
  const { on, paused } = useAi();
  const ask = useAskAll();
  const { understand } = useCoach();
  const profiles = useRecords("profiles");
  const sprints = useRecords("sprints");
  const checks = useRecords("mood_checks");
  /** What he has already, with the level his days show. */
  const his = useLevels();
  const [day] = useState(() => eveningDate(new Date(), timeZone));
  const [asking, setAsking] = useState(() => !laterToday(today) && (traitsDue(all("traits"), today) || !!openRound(all("traits"), today)));
  const [now, setNow] = useState<SetupProgress>(() => {
    const last = lastScores(profiles);
    const half = readSetup(day);
    if (half && PILLAR_KEYS.every((key) => half.began[key] === last[key]))
      // He picked nothing himself yet, and by now an AI may answer.
      return half.patterns || half.plan ? half : { ...half, page: "areas" };
    return { page: "areas", scores: last, began: last, ...NOTHING_SET };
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
  async function asked(scores: Scores): Promise<MonthAnswer | null> {
    if (!on || !navigator.onLine) return null;
    const plan = await new Promise<MonthAnswer | null>((done) => {
      setWait({ until: Date.now() + PLAN_MS, end: () => done(null) });
      const told = JSON.stringify([scores, toldSoFar(all("talk"), all("app_settings")[0]?.memory)]);
      oneAtATime("month", told, () => ask((from) => monthAsk(from, today, scores))).then((got) => {
        // Also when it comes late and he has gone on: help is open then.
        if (got?.danger) clearSetup();
        done(got && !got.danger ? got.answer : null);
      }, () => done(null));
    });
    if (here.current) setWait(null);
    return plan;
  }

  /** From a plan to the page about his levels. What his days show already counts more than what the AI guesses. */
  function stand(from: MonthAnswer, more: Partial<SetupProgress>) {
    const plan = withHis(from, his.map((a) => a.ability));
    const levels: FirstLevels = Object.fromEntries(
      plan.abilities.flatMap(({ ability, level }) => {
        const known = his.find((a) => a.ability === ability)?.level ?? level;
        return known ? [[ability, known]] : [];
      }),
    );
    const focus = plan.abilities.slice(0, IN_FOCUS).map((a) => a.ability);
    go({ ...now, ...more, plan, levels, focus, goals: plan.goals, page: "levels" });
  }

  async function scored() {
    if (now.plan) return go({ ...now, page: "levels" });
    const plan = now.patterns ? null : await asked(now.scores);
    if (!here.current) return;
    if (plan) stand(plan, {});
    else go({ ...now, page: "patterns" });
  }

  async function start(plan: MonthAnswer) {
    for (const old of sprints) if (old.status === "active") await put("sprints", { id: old.id, status: "archived" });
    await put("profiles", {
      version: profiles.length + 1,
      pillar_scores: now.scores,
      patterns: [...new Set(plan.abilities.flatMap((a) => a.pattern ?? []))],
    });
    await put("sprints", startSprint({ plan, focus: now.focus, goals: now.goals, today, number: sprints.length + 1 }));
    const counted = Object.fromEntries(his.map((a) => [a.ability, a.level]));
    await change({ abilities: withLevels(all("app_settings")[0]?.abilities ?? null, now.levels, counted, today) });
    // In the evening there is no room for it any more, so it is the first thing tomorrow.
    const first = localMinutes(new Date(), timeZone) >= times[EVENING_SLOT] ? addDays(today, 1) : today;
    await putDay("daily_cards", first, { focus: plan.focus, task_done: null });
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
  const content = () => {
    if (asking) return <Statements onDone={() => setAsking(false)} />;
    if (wait)
      return (
        <Moment waiting until={wait.until} onGiveUp={wait.end}>
          Reading all you told me. This can take a minute.
        </Moment>
      );
    if (page === "areas")
      return (
        <>
          <Sliders scores={scores} onChange={(changed) => go({ ...now, scores: changed, ...NOTHING_SET })} />
          <Button className="mt-8" onClick={scored}>
            Next
          </Button>
        </>
      );
    if (page === "patterns" || !now.plan)
      return (
        <PatternPage
          first={now.patterns ?? likely()}
          onNext={(patterns) => stand(ownPlan({ scores, patterns, his: his.map((a) => a.ability), today }), { patterns })}
          onBack={() => go({ ...now, patterns: null, page: "areas" })}
        />
      );
    if (page === "levels")
      return (
        <LevelsPage
          plan={now.plan}
          levels={now.levels}
          focus={now.focus}
          onChange={(next) => go({ ...now, ...next })}
          onNext={() => go({ ...now, page: "plan" })}
          onBack={() => go({ ...now, page: now.patterns ? "patterns" : "areas" })}
        />
      );
    return (
      <PlanPage
        plan={now.plan}
        levels={now.levels}
        focus={now.focus}
        goals={now.goals}
        onChange={(plan) => go({ ...now, plan })}
        onGoals={(goals) => go({ ...now, goals })}
        onStart={start}
        onBack={() => go({ ...now, page: "levels" })}
      />
    );
  };
  return (
    <Dialog page open onClose={onDone} title={asking ? HOW_I_SEE_MYSELF : wait ? "One moment" : TITLES[page]}>
      <div key={asking ? "statements" : page}>{content()}</div>
    </Dialog>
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
