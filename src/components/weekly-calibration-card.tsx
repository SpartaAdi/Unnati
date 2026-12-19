"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Lock, Sparkles } from "lucide-react";

interface WeeklyCalibrationCardProps {
  mode: "live" | "preview";
  unlocked: boolean;
  activeDays: number;
  requiredDays: number;
}

export function WeeklyCalibrationCard({
  mode,
  unlocked,
  activeDays,
  requiredDays,
}: WeeklyCalibrationCardProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!unlocked) {
    const pct = Math.min(100, Math.round((activeDays / requiredDays) * 100));
    return (
      <section className="bento-card p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-ink-muted">
            <Lock className="h-4 w-4" />
            <h2 className="text-sm font-semibold">Weekly Living Calibration</h2>
          </div>
          <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[10px] font-semibold text-ink-muted">
            Level 3
          </span>
        </div>
        <p className="mt-2 text-xs text-ink-secondary">
          {activeDays} of {requiredDays} active days to unlock weekly deep
          pattern synthesis.
        </p>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
          <div
            className="h-full rounded-full bg-indigo transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
        <Link
          href="/me#settings"
          className="mt-3 inline-block text-xs font-semibold text-indigo hover:underline"
        >
          Unlock All in Me → Settings
        </Link>
      </section>
    );
  }

  const handleRun = async () => {
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch("/api/weekly-review", { method: "POST" });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not run weekly review.");
        return;
      }
      setMessage("Weekly calibration saved!");
      router.refresh();
    } catch {
      setError("Network error running weekly review.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="bento-card p-5">
      <div className="flex items-center gap-2 text-indigo">
        <Sparkles className="h-4 w-4" />
        <h2 className="text-sm font-semibold text-ink">
          Weekly Living Calibration
        </h2>
      </div>
      <p className="mt-1.5 text-xs text-ink-secondary">
        Synthesize the last 7 days of moods and wins into 3 crisp bullets using
        Gemini deep review.
      </p>
      <button
        type="button"
        disabled={loading || mode !== "live"}
        onClick={() => void handleRun()}
        className="mt-3 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-ink px-4 text-xs font-semibold text-canvas transition active:scale-[0.99] disabled:opacity-50"
      >
        {loading ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Calibrating...
          </>
        ) : (
          <>
            <Sparkles className="h-3.5 w-3.5" />
            Run Weekly Calibration
          </>
        )}
      </button>

      {message && (
        <p className="mt-2.5 rounded-2xl bg-emerald-soft px-3 py-2 text-xs font-semibold text-emerald">
          {message}
        </p>
      )}
      {error && (
        <p className="mt-2.5 rounded-2xl bg-coral-soft px-3 py-2 text-xs text-coral">
          {error}
        </p>
      )}
    </section>
  );
}
