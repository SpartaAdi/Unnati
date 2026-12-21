"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
} from "lucide-react";
import { cleanText } from "@/lib/clean-text";
import { HrcmSlider } from "@/components/onboarding/hrcm-slider";
import { UnnatiLogo } from "@/components/unnati-logo";
import { VoiceTextarea } from "@/components/voice-field";
import { APP_NAME } from "@/lib/brand";
import {
  FRICTION_CHIPS,
  getLowestPillars,
  HRCM_PILLARS,
  TARGET_DIAGNOSTIC_QUESTIONS,
  type InterviewMessage,
  type InterviewTurnResponse,
} from "@/lib/onboarding/constants";
import type { HrcmPillarKey, HrcmScores } from "@/types/database";

type Stage =
  | "baseline-1"
  | "baseline-2"
  | "baseline-3"
  | "interview"
  | "synthesizing";

interface OnboardingFlowProps {
  initialScores?: HrcmScores;
  initialChips?: string[];
  initialContext?: string;
  isRetake?: boolean;
}

export function OnboardingFlow({
  initialScores,
  initialChips,
  initialContext,
  isRetake = false,
}: OnboardingFlowProps) {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("baseline-1");
  const [scores, setScores] = useState<Required<HrcmScores>>({
    health: initialScores?.health ?? 6,
    relationships: initialScores?.relationships ?? 6,
    career: initialScores?.career ?? 6,
    money: initialScores?.money ?? 5,
  });
  const [chips, setChips] = useState<string[]>(initialChips ?? []);
  const [context, setContext] = useState(initialContext ?? "");

  // Stage 2 state
  const [messages, setMessages] = useState<InterviewMessage[]>([]);
  const [answer, setAnswer] = useState("");
  const [questionNumber, setQuestionNumber] = useState(1);
  const [targetTotal, setTargetTotal] = useState(TARGET_DIAGNOSTIC_QUESTIONS);
  const [loadingAI, setLoadingAI] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [lastAction, setLastAction] = useState<"interview" | "synthesize">(
    "interview",
  );
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loadingAI]);

  const lowestPillars = getLowestPillars(scores);

  const toggleChip = (chip: string) => {
    setChips((prev) =>
      prev.includes(chip) ? prev.filter((item) => item !== chip) : [...prev, chip],
    );
  };

  const updateScore = (key: HrcmPillarKey, value: number) => {
    setScores((prev) => ({ ...prev, [key]: value }));
  };

  const runSynthesis = async (transcript: InterviewMessage[]) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setStage("synthesizing");
    setLastAction("synthesize");
    setAiError(null);

    try {
      const response = await fetch("/api/onboarding/synthesize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hrcmScores: scores,
          frictionChips: chips,
          context,
          history: transcript,
          isRetake,
        }),
      });

      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setStage("interview");
        setAiError(data.error ?? "Could not generate your dossier.");
        return;
      }

      router.replace(isRetake ? "/me" : "/tour?next=/");
      router.refresh();
    } catch {
      setStage("interview");
      setAiError("Network error while synthesizing your dossier. Please retry.");
    } finally {
      inFlightRef.current = false;
    }
  };

  const requestNextQuestion = async (history: InterviewMessage[]) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setLoadingAI(true);
    setLastAction("interview");
    setAiError(null);

    try {
      const response = await fetch("/api/onboarding/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hrcmScores: scores,
          frictionChips: chips,
          context,
          history,
        }),
      });

      const data = (await response.json()) as InterviewTurnResponse & {
        error?: string;
      };

      if (!response.ok) {
        setAiError(data.error ?? "Unable to reach Gemini right now.");
        return;
      }

      if (data.done || !data.question) {
        inFlightRef.current = false;
        await runSynthesis(history);
        return;
      }

      setQuestionNumber(data.questionNumber);
      setTargetTotal(data.targetTotal);
      setMessages([
        ...history,
        {
          role: "assistant",
          content: data.question,
          focusArea: data.focusArea,
        },
      ]);
      setTimeout(() => inputRef.current?.focus(), 60);
    } catch {
      setAiError("Network error while contacting Gemini. Please retry.");
    } finally {
      inFlightRef.current = false;
      setLoadingAI(false);
    }
  };

  const startDiagnostic = async () => {
    setStage("interview");
    setMessages([]);
    setQuestionNumber(1);
    setTargetTotal(TARGET_DIAGNOSTIC_QUESTIONS);
    await requestNextQuestion([]);
  };

  const handleSendAnswer = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const trimmed = answer.trim();
    if (!trimmed || loadingAI) return;

    const nextHistory: InterviewMessage[] = [
      ...messages,
      { role: "user", content: trimmed },
    ];
    setMessages(nextHistory);
    setAnswer("");
    await requestNextQuestion(nextHistory);
  };

  const handleRetry = async () => {
    if (lastAction === "synthesize") {
      await runSynthesis(messages);
    } else {
      await requestNextQuestion(messages);
    }
  };

  const handleStageBack = () => {
    if (stage === "baseline-2") setStage("baseline-1");
    if (stage === "baseline-3") setStage("baseline-2");
    if (stage === "interview") setStage("baseline-3");
  };

  const baselineStepIndex =
    stage === "baseline-1" ? 1 : stage === "baseline-2" ? 2 : 3;

  if (stage === "synthesizing") {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-[440px] flex-col items-center justify-center px-6 py-12 text-center lg:max-w-xl">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl border border-indigo/20 bg-indigo-soft text-indigo shadow-xs">
          <Sparkles className="h-7 w-7 animate-pulse" />
        </div>
        <h1 className="mt-6 text-2xl font-bold tracking-tight text-ink">
          Building your dossier
        </h1>
        <p className="mt-2 max-w-[300px] text-sm leading-relaxed text-ink-secondary">
          Mapping your top 3 patterns, blind spots, root beliefs, and 30-Day
          Rewire Plan.
        </p>
        <div className="mt-6 flex items-center gap-2 rounded-full bg-surface px-4 py-2 text-xs font-semibold text-ink-muted border border-border-subtle">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo" />
          Synthesizing with Gemini...
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[440px] flex-col px-4 pb-12 safe-pt lg:max-w-xl lg:py-10">
      {/* Top Bar */}
      <header className="mb-5 flex items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2.5">
          {stage !== "baseline-1" ? (
            <button
              type="button"
              onClick={handleStageBack}
              aria-label="Go back"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-border-subtle bg-surface text-ink transition active:scale-95"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          ) : isRetake ? (
            <Link
              href="/me"
              aria-label="Back to Me"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-border-subtle bg-surface text-ink transition active:scale-95"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
          ) : (
            <UnnatiLogo size={44} />
          )}

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              {stage === "interview"
                ? `${APP_NAME} · Diagnostic`
                : `${APP_NAME} · Step ${baselineStepIndex} of 3`}
            </p>
            <p className="text-sm font-semibold text-ink">
              {stage === "interview"
                ? `Question ${Math.min(questionNumber, targetTotal)} of ${targetTotal}`
                : "Personal Calibration"}
            </p>
          </div>
        </div>

        {stage === "interview" && (
          <span className="rounded-full bg-indigo-soft px-3 py-1 text-[11px] font-semibold text-indigo">
            {Math.round(
              (Math.min(questionNumber, targetTotal) / targetTotal) * 100,
            )}
            %
          </span>
        )}
      </header>

      {/* Top Progress Bar — ONLY for Step 1-3 (Diagnostic moves progress bar to BOTTOM) */}
      {stage !== "interview" && (
        <div className="mb-6 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
          <div
            className="h-full rounded-full bg-emerald transition-all duration-300"
            style={{ width: `${(baselineStepIndex / 3) * 100}%` }}
          />
        </div>
      )}

      {/* STAGE 1 — SCREEN 1: HRCM Sliders */}
      {stage === "baseline-1" && (
        <div className="flex flex-1 flex-col">
          <div className="mb-5">
            <h1 className="text-[26px] font-bold leading-tight tracking-tight text-ink">
              Where do your 4 pillars stand today?
            </h1>
            <p className="mt-1.5 text-sm text-ink-secondary">
              Honest snapshot from 0 to 10. No inflation needed.
            </p>
          </div>

          <div className="space-y-3">
            {HRCM_PILLARS.map((pillar) => (
              <HrcmSlider
                key={pillar.key}
                pillar={pillar}
                value={scores[pillar.key]}
                onChange={(val) => updateScore(pillar.key, val)}
              />
            ))}
          </div>

          <div className="mt-auto pt-6 safe-pb">
            <button
              type="button"
              onClick={() => setStage("baseline-2")}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-ink px-5 text-sm font-semibold text-canvas transition active:scale-[0.99]"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STAGE 1 — SCREEN 2: Friction Chips */}
      {stage === "baseline-2" && (
        <div className="flex flex-1 flex-col">
          <div className="mb-5">
            <h1 className="text-[26px] font-bold leading-tight tracking-tight text-ink">
              Which friction loops show up most?
            </h1>
            <p className="mt-1.5 text-sm text-ink-secondary">
              Select all that feel familiar lately. We&apos;ll diagnose only
              what matters.
            </p>
          </div>

          <div className="bento-card p-5">
            <div className="flex flex-wrap gap-2.5">
              {FRICTION_CHIPS.map((chip) => {
                const selected = chips.includes(chip);
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => toggleChip(chip)}
                    aria-pressed={selected}
                    className={`flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition active:scale-95 ${
                      selected
                        ? "border-ink bg-ink text-canvas shadow-xs"
                        : "border-border-subtle bg-canvas text-ink-secondary hover:border-border-strong"
                    }`}
                  >
                    {selected && <Check className="h-3.5 w-3.5" />}
                    {chip}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mt-3 text-center text-xs text-ink-muted">
            {chips.length === 0
              ? "Pick 1–4 chips for sharper diagnostic questions (optional)."
              : `${chips.length} selected`}
          </p>

          <div className="mt-auto pt-6 safe-pb">
            <button
              type="button"
              onClick={() => setStage("baseline-3")}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-ink px-5 text-sm font-semibold text-canvas transition active:scale-[0.99]"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STAGE 1 — SCREEN 3: Optional Context */}
      {stage === "baseline-3" && (
        <div className="flex flex-1 flex-col">
          <div className="mb-5">
            <h1 className="text-[26px] font-bold leading-tight tracking-tight text-ink">
              What&apos;s the #1 pattern you want to break in the next 30 days?
            </h1>
            <p className="mt-1.5 text-sm text-ink-secondary">
              Optional. One honest sentence sharpens the AI interview.
            </p>
          </div>

          <div className="bento-card p-5">
            <VoiceTextarea
              rows={4}
              value={context}
              onValueChange={setContext}
              maxLength={1500}
              showCount
              placeholder="e.g., Pausing instead of spiraling after blunt feedback at work..."
              className="rounded-2xl border border-border-subtle bg-canvas p-4 leading-relaxed text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
            />
          </div>

          {/* Focus Preview */}
          <div className="mt-4 rounded-3xl border border-indigo/20 bg-indigo-soft p-4">
            <div className="flex items-center gap-2 text-indigo">
              <Sparkles className="h-4 w-4" />
              <p className="text-xs font-semibold uppercase tracking-wider">
                Diagnostic Focus
              </p>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-ink">
              Next, Gemini will ask 6–8 sharp questions targeting only{" "}
              <span className="font-semibold">
                {lowestPillars
                  .map((p) => `${p.label} (${scores[p.key]}/10)`)
                  .join(" & ")}
              </span>
              {chips.length > 0 && (
                <>
                  {" "}
                  and{" "}
                  <span className="font-semibold">
                    {chips.slice(0, 3).join(", ")}
                    {chips.length > 3 ? ` +${chips.length - 3}` : ""}
                  </span>
                </>
              )}
              .
            </p>
          </div>

          <div className="mt-auto pt-6 safe-pb">
            <button
              type="button"
              onClick={startDiagnostic}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-ink px-5 text-sm font-semibold text-canvas transition active:scale-[0.99]"
            >
              <Sparkles className="h-4 w-4" />
              Start AI Diagnostic
            </button>
          </div>
        </div>
      )}

      {/* STAGE 2 — Adaptive AI Diagnostic Interview */}
      {stage === "interview" && (
        <div className="flex flex-1 flex-col gap-4">
          {/* Active Question Card + Answer Box DIRECTLY underneath */}
          {(() => {
            const lastAssistantIdx = (() => {
              for (let i = messages.length - 1; i >= 0; i -= 1) {
                if (messages[i].role === "assistant") return i;
              }
              return -1;
            })();
            const activeQuestion =
              lastAssistantIdx >= 0 ? messages[lastAssistantIdx] : null;
            const priorMessages =
              lastAssistantIdx > 0 ? messages.slice(0, lastAssistantIdx) : [];

            return (
              <div className="space-y-4">
                {activeQuestion && (
                  <div className="space-y-3 animate-fade-in">
                    <div>
                      {activeQuestion.focusArea && (
                        <span className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-indigo-soft px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-indigo">
                          {activeQuestion.focusArea}
                        </span>
                      )}
                      <div className="bento-card rounded-tl-lg px-5 py-4 text-[16px] font-medium leading-relaxed text-ink">
                        {cleanText(activeQuestion.content)}
                      </div>
                    </div>

                    <form onSubmit={handleSendAnswer} className="space-y-2.5">
                      <VoiceTextarea
                        ref={inputRef}
                        rows={4}
                        value={answer}
                        onValueChange={setAnswer}
                        maxLength={1500}
                        showCount
                        autoGrow
                        disabled={loadingAI}
                        placeholder="Speak or write honestly — take your space..."
                        className="rounded-2xl border border-border-subtle bg-surface p-4 leading-relaxed text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none disabled:opacity-50"
                      />
                      <button
                        type="submit"
                        disabled={!answer.trim() || loadingAI}
                        aria-label="Send answer"
                        className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-ink px-5 text-sm font-semibold text-canvas transition active:scale-[0.99] disabled:opacity-40"
                      >
                        {loadingAI ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Listening deeper...
                          </>
                        ) : (
                          <>
                            <Send className="h-4 w-4" />
                            Continue
                          </>
                        )}
                      </button>
                    </form>
                  </div>
                )}

                {loadingAI && !activeQuestion && (
                  <div className="bento-card flex items-center gap-2.5 px-5 py-4 text-sm font-medium text-ink-muted">
                    <Loader2 className="h-4 w-4 animate-spin text-indigo" />
                    Preparing your first question...
                  </div>
                )}

                {aiError && (
                  <div className="rounded-3xl border border-coral/25 bg-coral-soft p-4">
                    <p className="text-sm font-medium leading-relaxed text-coral">
                      {aiError}
                    </p>
                    <button
                      type="button"
                      onClick={handleRetry}
                      className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-semibold text-canvas transition active:scale-95"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Retry
                    </button>
                  </div>
                )}

                {priorMessages.length > 0 && (
                  <div className="space-y-2 border-t border-border-subtle pt-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      Earlier in this diagnostic
                    </p>
                    <div className="space-y-2">
                      {priorMessages.map((msg, idx) =>
                        msg.role === "assistant" ? (
                          <p
                            key={idx}
                            className="text-xs leading-relaxed text-ink-muted"
                          >
                            <span className="font-semibold text-ink-secondary">
                              Q:
                            </span>{" "}
                            {cleanText(msg.content)}
                          </p>
                        ) : (
                          <p
                            key={idx}
                            className="rounded-2xl bg-surface-muted px-3 py-2 text-xs leading-relaxed text-ink"
                          >
                            {msg.content}
                          </p>
                        ),
                      )}
                    </div>
                  </div>
                )}

                <div ref={endRef} />
              </div>
            );
          })()}

          {/* Progress Bar moved to BOTTOM of diagnostic screen */}
          <div className="mt-auto pt-6 safe-pb">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-ink-muted">
              <span>
                Question {Math.min(questionNumber, targetTotal)} of{" "}
                {targetTotal}
              </span>
              <span className="tabular-nums text-indigo">
                {Math.round(
                  (Math.min(questionNumber, targetTotal) / targetTotal) * 100,
                )}
                %
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-indigo transition-all duration-300"
                style={{
                  width: `${Math.min(100, (Math.min(questionNumber, targetTotal) / targetTotal) * 100)}%`,
                }}
              />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
