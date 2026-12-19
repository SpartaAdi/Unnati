"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, Check, Lock, Pause, Play, RotateCcw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { awardXpAndStats } from "@/lib/gamification";

const DURATIONS = [5, 10, 15] as const;

interface SoloCalmTimerProps {
  mode: "live" | "preview";
  userId: string | null;
  unlocked: boolean;
  activeDays: number;
  requiredDays: number;
}

function formatMMSS(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function SoloCalmTimer({
  mode,
  userId,
  unlocked,
  activeDays,
  requiredDays,
}: SoloCalmTimerProps) {
  const router = useRouter();
  const [minutes, setMinutes] = useState<(typeof DURATIONS)[number]>(5);
  const [secondsLeft, setSecondsLeft] = useState(5 * 60);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (!running || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setCompleted(true);
          if (mode === "live" && userId) {
            const supabase = createClient();
            if (supabase) {
              void awardXpAndStats(supabase, userId, "solo_calm");
            }
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, secondsLeft, mode, userId]);

  const selectDuration = (mins: (typeof DURATIONS)[number]) => {
    setRunning(false);
    setCompleted(false);
    setMinutes(mins);
    setSecondsLeft(mins * 60);
  };

  if (!unlocked) {
    const pct = Math.min(100, Math.round((activeDays / requiredDays) * 100));
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-5 pb-10 safe-pt">
        <header className="mb-8 flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={() => router.back()}
            aria-label="Back"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-border-subtle bg-surface text-ink"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
            Solo Calm Timer
          </span>
          <div className="w-11" />
        </header>

        <div className="bento-card my-auto p-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-soft text-indigo">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-ink">
            Unlocks at Level 3
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            {activeDays} of {requiredDays} active days complete.
          </p>
          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-indigo"
              style={{ width: `${pct}%` }}
            />
          </div>
          <Link
            href="/me#settings"
            className="mt-6 flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-ink text-sm font-semibold text-canvas"
          >
            Unlock All in Me → Settings
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-5 pb-10 safe-pt">
      <header className="mb-6 flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="Back"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-border-subtle bg-surface text-ink transition active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
          Comfort With Yourself
        </span>
        <div className="w-11" />
      </header>

      <div className="flex flex-1 flex-col items-center justify-center text-center">
        {/* Duration Selector */}
        <div className="mb-10 flex items-center gap-2 rounded-full border border-border-subtle bg-surface p-1">
          {DURATIONS.map((mins) => (
            <button
              key={mins}
              type="button"
              onClick={() => selectDuration(mins)}
              className={`min-h-[40px] rounded-full px-4 text-xs font-semibold transition ${
                minutes === mins
                  ? "bg-ink text-canvas"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {mins} min
            </button>
          ))}
        </div>

        {/* Breathing Circle */}
        <div className="relative flex h-60 w-60 items-center justify-center">
          <motion.div
            animate={
              running
                ? { scale: [1, 1.24, 1], opacity: [0.35, 0.7, 0.35] }
                : { scale: 1, opacity: 0.35 }
            }
            transition={
              running
                ? { duration: 8, repeat: Infinity, ease: "easeInOut" }
                : { duration: 0.4 }
            }
            className="absolute inset-0 rounded-full bg-emerald-soft"
          />
          <motion.div
            animate={
              running
                ? { scale: [0.95, 1.12, 0.95] }
                : { scale: 1 }
            }
            transition={
              running
                ? { duration: 8, repeat: Infinity, ease: "easeInOut" }
                : { duration: 0.4 }
            }
            className="relative flex h-44 w-44 flex-col items-center justify-center rounded-full border border-emerald/25 bg-surface shadow-lg"
          >
            {completed ? (
              <>
                <Check className="h-10 w-10 text-emerald" />
                <p className="mt-1 text-xs font-semibold text-emerald">
                  Complete (+15 XP)
                </p>
              </>
            ) : (
              <>
                <p className="text-4xl font-bold tracking-tight tabular-nums text-ink">
                  {formatMMSS(secondsLeft)}
                </p>
                <p className="mt-1 text-[11px] font-medium text-ink-muted">
                  {running ? "Breathe soft & slow" : "Ready in silence"}
                </p>
              </>
            )}
          </motion.div>
        </div>

        <p className="mt-8 max-w-[260px] text-xs leading-relaxed text-ink-secondary">
          No screen scrolling. Just sit calmly with yourself until the soft
          timer finishes.
        </p>

        {/* Controls */}
        <div className="mt-8 flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              setCompleted(false);
              setRunning((r) => !r);
            }}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald text-white shadow-lg transition active:scale-95"
            aria-label={running ? "Pause silence timer" : "Start silence timer"}
          >
            {running ? (
              <Pause className="h-6 w-6" />
            ) : (
              <Play className="h-6 w-6 translate-x-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => selectDuration(minutes)}
            aria-label="Reset timer"
            className="flex h-12 w-12 items-center justify-center rounded-full border border-border-subtle bg-surface text-ink-secondary transition active:scale-95"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>
    </main>
  );
}
