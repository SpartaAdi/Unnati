import { Flame, Sparkles } from "lucide-react";
import { Define } from "@/components/define";
import { PageHeader } from "@/components/page-header";
import { PageTransition } from "@/components/page-transition";
import { WeeklyCalibrationCard } from "@/components/weekly-calibration-card";
import { getDashboardSnapshot } from "@/lib/data/queries";
import { getEffectiveLevel, LEVEL_THRESHOLDS } from "@/lib/unlocks";

export const dynamic = "force-dynamic";

export default async function TrendsPage() {
  const { mode, latestReview, pulses, profile } = await getDashboardSnapshot();
  const effectiveLevel = getEffectiveLevel(profile);
  const activeDays = profile?.active_days ?? 0;
  const ratioPct = latestReview
    ? Math.round(latestReview.positive_ratio * 100)
    : pulses.length > 0
      ? Math.round(
          (pulses.filter((p) => p.valence === "positive").length /
            pulses.length) *
            100,
        )
      : 0;

  return (
    <PageTransition>
      <div className="space-y-4">
        <PageHeader
          eyebrow={`Week ${latestReview?.week_number ?? 1}`}
          title="Trends"
          mode={mode}
          infoTitle="Spot patterns gently"
          infoBullets={[
            "Track how often your Mood Checks lean calm and positive.",
            "See the recurring triggers that drain your energy most often.",
            "Deeper weekly summaries unlock automatically as your check-ins build up.",
          ]}
        />

        {/* Positive Ratio Card */}
        <section className="bento-card p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Positive Ratio
              </p>
              <p className="mt-2 text-4xl font-bold tracking-tight tabular-nums text-ink">
                {latestReview || pulses.length > 0 ? `${ratioPct}%` : "—"}
              </p>
              <p className="mt-1 text-sm text-ink-secondary">
                Share of calm, steady mood checks logged recently.
              </p>
            </div>
            <span className="rounded-full bg-emerald-soft px-3 py-1 text-xs font-semibold text-emerald">
              {ratioPct >= 60 ? "Steady" : "Building"}
            </span>
          </div>

          <div className="mt-5 h-3 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-emerald transition-all"
              style={{ width: `${Math.min(100, Math.max(0, ratioPct))}%` }}
            />
          </div>
        </section>

        {/* Weekly Synthesis */}
        <section className="bento-card p-5">
          <div className="flex items-center gap-2 text-indigo">
            <Sparkles className="h-4 w-4" />
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em]">
              Weekly Summary
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-ink">
            {latestReview?.insights ??
              "Once your first weekly review runs, crisp bullet insights connecting your moods and triggers will appear here."}
          </p>
        </section>

        {/* Top Triggers */}
        <section className="bento-card p-5">
          <div className="mb-3 flex items-center gap-2 text-coral">
            <Flame className="h-4 w-4" />
            <h2 className="text-sm font-semibold text-ink">
              <Define term="Trigger">Top Triggers</Define>
            </h2>
          </div>

          {latestReview?.top_triggers?.length ? (
            <div className="flex flex-wrap gap-2">
              {latestReview.top_triggers.map((trigger) => (
                <span
                  key={trigger}
                  className="rounded-full bg-coral-soft px-3.5 py-2 text-xs font-semibold text-coral"
                >
                  {trigger}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-ink-muted">
              Recurring triggers will surface automatically from your Mood
              Checks.
            </p>
          )}
        </section>

        {/* Level 3: Weekly Living Calibration */}
        <WeeklyCalibrationCard
          mode={mode}
          unlocked={effectiveLevel >= 3}
          activeDays={activeDays}
          requiredDays={LEVEL_THRESHOLDS[3]}
        />

        {/* Rhythm Preview */}
        <section className="bento-card p-5">
          <h2 className="text-sm font-semibold text-ink">30-Day Rhythm</h2>
          <p className="mt-1 text-xs text-ink-muted">
            Visual snapshot ready for your daily check-in history.
          </p>
          <div className="mt-4 flex h-28 items-end justify-between gap-2 rounded-2xl bg-canvas p-4">
            {[40, 58, 46, 72, 64, 80, 68].map((height, idx) => (
              <div
                key={idx}
                className="flex flex-1 flex-col items-center gap-2"
              >
                <div
                  className={`w-full rounded-full ${
                    height >= 60 ? "bg-emerald/75" : "bg-amber/65"
                  }`}
                  style={{ height: `${height}%` }}
                />
              </div>
            ))}
          </div>
        </section>
      </div>
    </PageTransition>
  );
}
