"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Check,
  Heart,
  Loader2,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Timer,
} from "lucide-react";
import { ReplyShieldTab } from "@/components/reply-shield-tab";
import { cleanText } from "@/lib/clean-text";

const COOLDOWN_SECONDS = 10 * 60;

interface SosResetFlowProps {
  unlocked: boolean;
  activeDays: number;
  requiredDays: number;
  onLogMood: () => void;
  onClose: () => void;
}

function formatTimer(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function SosResetFlow({
  unlocked,
  activeDays,
  requiredDays,
  onLogMood,
  onClose,
}: SosResetFlowProps) {
  const [activeTab, setActiveTab] = useState<"reset" | "shield">("reset");
  const [secondsLeft, setSecondsLeft] = useState(COOLDOWN_SECONDS);
  const [running, setRunning] = useState(false);

  const [fact, setFact] = useState("");
  const [story, setStory] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    reframe: string;
    resetSteps: string[];
  } | null>(null);
  const [checkedSteps, setCheckedSteps] = useState<number[]>([]);
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (!running || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, secondsLeft]);

  if (!unlocked) {
    const pct = Math.min(100, Math.round((activeDays / requiredDays) * 100));
    return (
      <div className="space-y-4">
        <div className="rounded-3xl border border-indigo/20 bg-indigo-soft p-5 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-surface text-indigo">
            <Lock className="h-5 w-5" />
          </div>
          <p className="mt-3 text-base font-bold text-ink">
            SOS Reset unlocks at Level 2
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            {activeDays} of {requiredDays} active days complete.
          </p>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface">
            <div
              className="h-full rounded-full bg-indigo transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <Link
          href="/me#settings"
          onClick={onClose}
          className="flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-ink px-4 text-sm font-semibold text-canvas"
        >
          Unlock All in Me → Settings
        </Link>
      </div>
    );
  }

  const toggleStep = (index: number) => {
    setCheckedSteps((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index],
    );
  };

  const handleGenerate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!fact.trim() || !story.trim() || loading || inFlightRef.current) return;

    inFlightRef.current = true;
    setLoading(true);
    setError(null);
    setCheckedSteps([]);

    try {
      const response = await fetch("/api/sos-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fact: fact.trim(), story: story.trim() }),
      });

      const data = (await response.json()) as {
        error?: string;
        reframe?: string;
        reset_steps?: string[];
      };

      if (!response.ok) {
        setError(data.error ?? "Could not generate your reset.");
        return;
      }

      setResult({
        reframe: cleanText(data.reframe),
        resetSteps: (data.reset_steps ?? []).map(cleanText),
      });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  };

  const pctTimer = ((COOLDOWN_SECONDS - secondsLeft) / COOLDOWN_SECONDS) * 100;

  return (
    <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-0.5">
      {/* Clean 2-Tab Switch: Reset | Reply Shield */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-surface-muted p-1">
        <button
          type="button"
          onClick={() => setActiveTab("reset")}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition ${
            activeTab === "reset"
              ? "bg-surface text-ink shadow-xs"
              : "text-ink-muted"
          }`}
        >
          <Timer className="h-3.5 w-3.5" />
          Reset
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("shield")}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition ${
            activeTab === "shield"
              ? "bg-surface text-ink shadow-xs"
              : "text-ink-muted"
          }`}
        >
          <Shield className="h-3.5 w-3.5 text-indigo" />
          Reply Shield
        </button>
      </div>

      {activeTab === "shield" ? (
        <ReplyShieldTab />
      ) : (
        <>
      {/* 10-Min Cooldown Timer */}
      <div className="rounded-2xl border border-coral/25 bg-coral-soft p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Timer className="h-5 w-5 text-coral" />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-coral">
                10-Min Cooldown
              </p>
              <p className="text-xl font-bold tabular-nums text-ink">
                {formatTimer(secondsLeft)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-coral text-white transition active:scale-95"
              aria-label={running ? "Pause cooldown timer" : "Start cooldown timer"}
            >
              {running ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4 translate-x-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(COOLDOWN_SECONDS);
              }}
              aria-label="Reset cooldown timer"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-surface text-ink-secondary transition active:scale-95"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface/80">
          <div
            className="h-full rounded-full bg-coral transition-all"
            style={{ width: `${pctTimer}%` }}
          />
        </div>
      </div>

      {/* 2 Inputs: Fact + Story */}
      {!result ? (
        <form onSubmit={handleGenerate} className="space-y-3">
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              What happened (Fact)?
            </label>
            <input
              type="text"
              value={fact}
              onChange={(e) => setFact(e.target.value)}
              maxLength={280}
              placeholder="e.g., My message got a one-word reply."
              className="min-h-[48px] w-full rounded-2xl border border-border-subtle bg-canvas px-4 text-base text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Story in my head?
            </label>
            <textarea
              rows={2}
              value={story}
              onChange={(e) => setStory(e.target.value)}
              maxLength={280}
              placeholder="e.g., They're upset and about to pull back."
              className="w-full resize-none rounded-2xl border border-border-subtle bg-canvas px-4 py-3 text-base text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-2xl bg-coral-soft px-3.5 py-2.5 text-xs font-medium text-coral">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !fact.trim() || !story.trim()}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-ink px-4 text-sm font-semibold text-canvas transition active:scale-[0.99] disabled:opacity-45"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Grounding...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Get Reframe &amp; 60-Sec Reset
              </>
            )}
          </button>
        </form>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-3"
        >
          <div className="rounded-2xl bg-indigo-soft p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo">
              Grounded Reframe
            </p>
            <p className="mt-1 text-sm font-medium leading-relaxed text-ink">
              {cleanText(result.reframe)}
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-emerald">
              <Heart className="h-4 w-4" />
              <p className="text-xs font-semibold uppercase tracking-wider">
                60-Sec Reset (Hand on Heart)
              </p>
            </div>
            {result.resetSteps.map((step, index) => {
              const checked = checkedSteps.includes(index);
              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => toggleStep(index)}
                  className={`flex w-full items-start gap-3 rounded-2xl border px-3.5 py-3 text-left transition ${
                    checked
                      ? "border-emerald/30 bg-emerald-soft"
                      : "border-border-subtle bg-canvas"
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                      checked
                        ? "border-emerald bg-emerald text-white"
                        : "border-border-strong bg-surface"
                    }`}
                  >
                    {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                  </span>
                  <span className="text-xs font-medium leading-relaxed text-ink">
                    {cleanText(step)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setFact("");
                setStory("");
              }}
              className="min-h-[46px] rounded-2xl border border-border-subtle bg-canvas px-3 text-xs font-semibold text-ink-secondary"
            >
              Reset another
            </button>
            <button
              type="button"
              onClick={onLogMood}
              className="min-h-[46px] rounded-2xl bg-ink px-3 text-xs font-semibold text-canvas"
            >
              Log Mood Check
            </button>
          </div>
        </motion.div>
      )}
        </>
      )}
    </div>
  );
}
