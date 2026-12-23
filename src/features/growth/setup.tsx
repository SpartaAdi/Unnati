"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { LongText } from "@/components/ui/long-text";
import { Allow, ALLOW_TITLE } from "@/features/coach/allow";
import { useGemini } from "@/features/coach/coach-provider";
import { useReplies } from "@/features/coach/replies";
import { Moment } from "@/features/write/reply";
import { useCoach } from "@/features/write/use-coach";
import { lastScores } from "@/lib/coach/areas";
import type { Answers, AskOf, Danger, PlanAnswer } from "@/lib/coach/asks";
import { isPattern, type Pattern, PATTERN_KEYS, PLAYBOOK } from "@/lib/coach/playbook";
import { bandLine, ownPlan, PILLAR_KEYS, PILLARS, type Scores, startSprint } from "@/lib/coach/sprint";
import { topPatterns } from "@/lib/coach/tally";
import { newest } from "@/lib/coach/week";
import { usePutDay, useRecords, useSettings, useStore } from "@/lib/data-provider";
import { eveningDate, type LocalDate } from "@/lib/day";
import { clearSetup, readSetup, type SetupProgress, writeSetup } from "@/lib/store/setup";
import { PlanPage } from "./plan-page";

const MOST = 3;
/** The first is always this one. Gemini writes the others, or these are asked. */
const QUESTIONS = [
  "What has been bothering you most lately?",
  "When it happens, what do you do, and what do you wish you did?",
  "What would be different in 30 days?",
];
const QUESTION_MS = 8_000;
const PLAN_MS = 20_000;
const [SLIDERS, PATTERNS, PLAN] = [0, 4, 5];

const titleOf = (page: number) =>
  page === SLIDERS
    ? "How is life now?"
    : page === PATTERNS
      ? "What stays with you most?"
      : page === PLAN
        ? "Your 30 days"
        : `Question ${page} of ${QUESTIONS.length}`;

/** Two minutes: four sliders, three questions, one plan. Only the plan is kept. */
export function Setup({ today, onDone }: { today: LocalDate; onDone(): void }) {
  const { all, put } = useStore();
  const putDay = usePutDay();
  const { timeZone } = useSettings();
  const gemini = useGemini();
  const { understand, keepDanger } = useCoach();
  const replies = useReplies();
  const profiles = useRecords("profiles");
  const sprints = useRecords("sprints");
  const checks = useRecords("mood_checks");
  const cards = useRecords("daily_cards");
  const [day] = useState(() => eveningDate(new Date(), timeZone));
  const [now, setNow] = useState<SetupProgress>(
    () => {
      const last = lastScores(profiles);
      const half = readSetup(day);
      if (half && PILLAR_KEYS.every((key) => !half.began || half.began[key] === last[key])) return half;
      const { questions, answers, since } = half ?? { questions: [QUESTIONS[0]], answers: [], since: [] };
      return { page: SLIDERS, scores: last, began: last, questions, answers, since, patterns: null, plan: null };
    },
  );
  /** While Gemini reads: until when, and what ends the wait. */
  const [wait, setWait] = useState<{ until: number; end(): void } | null>(null);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  // Unsafe words in an answer: help is open, and there is no advice today.
  const leave = useEffectEvent(onDone);
  const { paused } = gemini;
  useEffect(() => {
    if (paused) leave();
  }, [paused]);

  function go(next: SetupProgress) {
    setNow(next);
    writeSetup(day, next);
  }

  const yes = () => all("app_settings")[0]?.gemini_since ?? null;

  /** What Gemini says to his answers so far, or null: it may not read them, failed, took too long, or he did not wait. */
  async function within<K extends "question" | "plan">(kind: K, ms: number, { scores, questions, answers, since }: SetupProgress) {
    const may = () => since.every((s) => s !== null && s === yes());
    if (!gemini.on || !navigator.onLine || !may()) return null;
    const told = answers.map((answer, n) => ({ question: questions[n], answer }));
    const answer = await new Promise<Exclude<Answers[K], Danger> | null>((done) => {
      setWait({ until: Date.now() + ms, end: () => done(null) });
      void gemini.ask({ kind, scores, told } as AskOf<K>, may).then(async (got) => {
        if (!got || !("danger" in got)) return done(got as Exclude<Answers[K], Danger> | null);
        // Also when it comes late and he has gone on. The newest answer is the likeliest reason.
        clearSetup();
        await keepDanger(answers.at(-1)!);
        replies.danger();
      });
    });
    if (here.current) setWait(null);
    return answer;
  }

  async function answered(i: number, text: string) {
    const same = now.answers[i] === text;
    // Everything after a changed answer was about the old one.
    const kept: SetupProgress = same
      ? now
      : {
          ...now,
          answers: [...now.answers.slice(0, i), text],
          since: [...now.since.slice(0, i), yes()],
          questions: now.questions.slice(0, i + 1),
          plan: null,
          patterns: null,
        };
    go(kept);
    if (i + 1 < QUESTIONS.length) {
      if (kept.questions[i + 1]) return go({ ...kept, page: i + 2 });
      const got = await within("question", QUESTION_MS, kept);
      if (here.current) go({ ...kept, questions: [...kept.questions, got?.question ?? QUESTIONS[i + 1]], page: i + 2 });
      return;
    }
    const plan = kept.plan ?? (await within("plan", PLAN_MS, kept));
    if (here.current) go({ ...kept, plan, page: plan ? PLAN : PATTERNS });
  }

  async function start(plan: PlanAnswer) {
    for (const old of sprints) if (old.status === "active") await put("sprints", { id: old.id, status: "archived" });
    await put("profiles", { version: profiles.length + 1, pillar_scores: now.scores, patterns: plan.plans.map((p) => p.pattern) });
    await put("sprints", startSprint({ plan, today, number: sprints.length + 1 }));
    await putDay("daily_cards", today, { focus: plan.focus, practice: plan.practice, practice_done: null });
    clearSetup();
    onDone();
  }

  /** The likeliest first: from what he just said, then from what has come up lately. */
  function likely(): Pattern[] {
    const said = now.answers.slice(0, 2).map((text) => understand(text, "tough").pattern);
    const lately = topPatterns(checks, today, 30).filter((p) => p.weight > 0).map((p) => p.pattern);
    const before = lately.length ? lately : (newest(profiles, "patterns") ?? []);
    return [...new Set([...said, ...before].filter(isPattern))].slice(0, MOST);
  }

  const { page, scores } = now;
  const asking = gemini.state === "not_asked";
  return (
    <Dialog page open onClose={onDone} title={asking ? ALLOW_TITLE : wait ? "One moment" : titleOf(page)}>
      {asking ? (
        <Allow onAnswer={() => {}} />
      ) : wait ? (
        <Moment waiting until={wait.until} onGiveUp={wait.end}>
          Reading your answers.
        </Moment>
      ) : page === SLIDERS ? (
        <Sliders
          scores={scores}
          onChange={(changed) => go({ ...now, scores: changed, plan: null, patterns: null })}
          onNext={() => go({ ...now, page: 1 })}
        />
      ) : page === PATTERNS ? (
        <PatternPage
          first={now.patterns ?? likely()}
          onNext={(patterns) =>
            go({ ...now, patterns, plan: ownPlan({ scores, patterns, cards, today }), page: PLAN })
          }
          onBack={() => go({ ...now, page: QUESTIONS.length })}
        />
      ) : page === PLAN && now.plan ? (
        <PlanPage
          plan={now.plan}
          onChange={(plan) => go({ ...now, plan })}
          onStart={start}
          onBack={() => go({ ...now, page: now.patterns ? PATTERNS : QUESTIONS.length })}
        />
      ) : (
        <LongText
          key={page}
          draftKey={`setup:answer-${page - 1}`}
          initialText={now.answers[page - 1] ?? ""}
          label={now.questions[page - 1]}
          buttons={({ submit, empty, tooLong }) => (
            <div className="flex gap-3">
              {/* The box does not wait for Gemini. Its page does. */}
              <Button disabled={empty || tooLong} onClick={() => submit((text) => void answered(page - 1, text))}>
                Next
              </Button>
              <Button variant="quiet" onClick={() => go({ ...now, page: page - 1 })}>
                Back
              </Button>
            </div>
          )}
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

/** Only without Gemini: he picks what it would have read from his answers. */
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
