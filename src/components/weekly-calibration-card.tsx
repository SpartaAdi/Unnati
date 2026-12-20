"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2, Lock, Sparkles } from "lucide-react";
import { useOptionalAppData } from "@/components/app-data-provider";
import { HrcmSlider } from "@/components/onboarding/hrcm-slider";
import { cleanText } from "@/lib/clean-text";
import { HRCM_PILLARS } from "@/lib/onboarding/constants";
import type { HrcmScores } from "@/types/database";

interface CalibrationData {
  trigger_reality_check: string[];
  deeper_pattern: string;
  suggested_plan_updates: {
    new_belief?: string;
    new_action?: string;
    health_rule?: string;
  };
  hrcm_prompt: string;
}

interface WeeklyCalibrationCardProps {
  mode: "live" | "preview";
  unlocked: boolean;
  activeDays: number;
  requiredDays: number;
  daysSinceLastReview: number | null;
  initialScores: HrcmScores;
}

export function WeeklyCalibrationCard({
  mode,
  unlocked,
  activeDays,
  requiredDays,
  daysSinceLastReview,
  initialScores,
}: WeeklyCalibrationCardProps) {
  const router = useRouter();
  const appData = useOptionalAppData();
  const [loading, setLoading] = useState(false);
  const [evolving, setEvolving] = useState(false);
  const [evolvedVersion, setEvolvedVersion] = useState<number | null>(null);
  const [calibration, setCalibration] = useState<CalibrationData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);
  const [scores, setScores] = useState<Required<HrcmScores>>({
    health: initialScores.health ?? 6,
    relationships: initialScores.relationships ?? 6,
    career: initialScores.career ?? 6,
    money: initialScores.money ?? 5,
  });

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
          calibration.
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

  const daysSince = daysSinceLastReview;
  const dueNow = daysSince === null || daysSince >= 7;

  const handleRun = async (force = false) => {
    if (loading || inFlightRef.current) return;
    inFlightRef.current = true;
    setLoading(true);
    setError(null);
    setEvolvedVersion(null);
    try {
      const response = await fetch("/api/weekly-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ force }),
      });
      const data = (await response.json()) as {
        error?: string;
        calibration?: CalibrationData;
      };
      if (!response.ok) {
        setError(data.error ?? "Could not run weekly calibration.");
        return;
      }
      if (data.calibration) {
        setCalibration({
          trigger_reality_check: (
            data.calibration.trigger_reality_check ?? []
          ).map(cleanText),
          deeper_pattern: cleanText(data.calibration.deeper_pattern),
          suggested_plan_updates: {
            new_belief: data.calibration.suggested_plan_updates.new_belief
              ? cleanText(data.calibration.suggested_plan_updates.new_belief)
              : undefined,
            new_action: data.calibration.suggested_plan_updates.new_action
              ? cleanText(data.calibration.suggested_plan_updates.new_action)
              : undefined,
            health_rule: data.calibration.suggested_plan_updates.health_rule
              ? cleanText(data.calibration.suggested_plan_updates.health_rule)
              : undefined,
          },
          hrcm_prompt: cleanText(data.calibration.hrcm_prompt),
        });
      }
      if (appData) {
        void appData.refresh();
      } else {
        router.refresh();
      }
    } catch {
      setError("Network error running weekly calibration.");
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  };

  const handleEvolve = async () => {
    if (!calibration || evolving) return;
    setEvolving(true);
    setError(null);
    try {
      const response = await fetch("/api/weekly-review/evolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hrcmScores: scores,
          deeperPattern: calibration.deeper_pattern,
          newBelief: calibration.suggested_plan_updates.new_belief,
          newAction: calibration.suggested_plan_updates.new_action,
          healthRule: calibration.suggested_plan_updates.health_rule,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        version?: number;
      };
      if (!response.ok) {
        setError(data.error ?? "Could not evolve profile.");
        return;
      }
      setEvolvedVersion(data.version ?? null);
      if (appData) {
        appData.patchProfile({
          hrcm_scores: scores,
          ...(data.version ? { version: data.version } : {}),
        });
        void appData.refresh();
      } else {
        router.refresh();
      }
    } catch {
      setError("Network error evolving profile.");
    } finally {
      setEvolving(false);
    }
  };

  return (
    <section className="bento-card space-y-4 p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-indigo">
            <Sparkles className="h-4 w-4" />
            <h2 className="text-sm font-semibold text-ink">
              Weekly Living Calibration
            </h2>
          </div>
          <p className="mt-1 text-xs text-ink-secondary">
            {dueNow
              ? "Ready to calibrate from your last 7 days of aggregated stats."
              : `Last run ${daysSince}d ago · next scheduled at 7 days.`}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-indigo-soft px-2.5 py-0.5 text-[10px] font-semibold text-indigo">
          1× / week
        </span>
      </div>

      <button
        type="button"
        disabled={loading || mode !== "live"}
        onClick={() => void handleRun(!dueNow)}
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-ink px-4 text-xs font-semibold text-canvas transition active:scale-[0.99] disabled:opacity-50"
      >
        {loading ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Analyzing last 7 days...
          </>
        ) : (
          <>
            <Sparkles className="h-3.5 w-3.5" />
            {dueNow ? "Run Weekly Calibration" : "Manual Test Trigger"}
          </>
        )}
      </button>

      {error && (
        <p className="rounded-2xl bg-coral-soft px-3.5 py-2.5 text-xs text-coral">
          {error}
        </p>
      )}

      {calibration && (
        <div className="space-y-4 border-t border-border-subtle pt-4">
          {/* Expected vs Actual Trigger Reality Check */}
          <div className="rounded-2xl bg-canvas border border-border-subtle p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Expected vs. Actual Triggers
            </p>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-ink-secondary">
              {calibration.trigger_reality_check.map((bullet, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-coral" />
                  <span>{cleanText(bullet)}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Deeper Pattern Noticed */}
          <div className="rounded-2xl bg-amber-soft p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber">
              Deeper Pattern Noticed
            </p>
            <p className="mt-1 text-xs font-medium leading-relaxed text-ink">
              {cleanText(calibration.deeper_pattern)}
            </p>
          </div>

          {/* Suggested micro-updates */}
          <div className="rounded-2xl bg-indigo-soft p-3.5 space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo">
              Suggested 30-Day Plan Updates
            </p>
            {calibration.suggested_plan_updates.new_belief && (
              <p className="text-xs text-ink">
                <span className="font-semibold">Belief:</span>{" "}
                {cleanText(calibration.suggested_plan_updates.new_belief)}
              </p>
            )}
            {calibration.suggested_plan_updates.new_action && (
              <p className="text-xs text-ink">
                <span className="font-semibold">Action:</span>{" "}
                {cleanText(calibration.suggested_plan_updates.new_action)}
              </p>
            )}
            {calibration.suggested_plan_updates.health_rule && (
              <p className="text-xs text-ink">
                <span className="font-semibold">Health floor:</span>{" "}
                {cleanText(calibration.suggested_plan_updates.health_rule)}
              </p>
            )}
          </div>

          {/* Quick HRCM Re-Score Sliders */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-ink">
              {calibration.hrcm_prompt || "Quick HRCM re-score (0–10):"}
            </p>
            {HRCM_PILLARS.map((pillar) => (
              <HrcmSlider
                key={pillar.key}
                pillar={pillar}
                value={scores[pillar.key]}
                onChange={(val) =>
                  setScores((prev) => ({ ...prev, [pillar.key]: val }))
                }
              />
            ))}
          </div>

          {/* 1-Tap Approve & Evolve */}
          <button
            type="button"
            disabled={evolving || evolvedVersion !== null}
            onClick={() => void handleEvolve()}
            className={`flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold transition ${
              evolvedVersion !== null
                ? "bg-emerald-soft text-emerald"
                : "bg-emerald text-white"
            }`}
          >
            {evolvedVersion !== null ? (
              <>
                <Check className="h-4 w-4" />
                Evolved to Profile v{evolvedVersion}
              </>
            ) : evolving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Evolving profile...
              </>
            ) : (
              "Approve & Evolve My Profile"
            )}
          </button>
        </div>
      )}
    </section>
  );
}
