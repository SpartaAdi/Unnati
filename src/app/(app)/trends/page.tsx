import { Flame, Smile, Sparkles } from "lucide-react";
import { Define } from "@/components/define";
import { EqRing } from "@/components/eq-ring";
import { PageHeader } from "@/components/page-header";
import { PageTransition } from "@/components/page-transition";
import { TimeHeatmap } from "@/components/time-heatmap";
import { EqTrendChart, MoodRatioChart } from "@/components/trends-charts";
import { WeeklyCalibrationCard } from "@/components/weekly-calibration-card";
import { getDashboardSnapshot } from "@/lib/data/queries";
import {
  build30DayRatioSeries,
  computeTimeOfDayHeatmap,
  getTopCounts,
} from "@/lib/gamification";
import { getEffectiveLevel, LEVEL_THRESHOLDS } from "@/lib/unlocks";

export const dynamic = "force-dynamic";

export default async function TrendsPage() {
  const {
    mode,
    eq,
    eqWeeklyDelta,
    eqSnapshots,
    reviews,
    latestReview,
    pulses,
    profile,
    reminderSlots,
  } = await getDashboardSnapshot();

  const effectiveLevel = getEffectiveLevel(profile);
  const activeDays = profile?.active_days ?? 0;
  const ratioSeries = build30DayRatioSeries(pulses);
  const heatmap = computeTimeOfDayHeatmap(pulses, reminderSlots);
  const topTriggers = getTopCounts(
    pulses.map((p) => p.trigger_tag),
    5,
  );
  const topEmotions = getTopCounts(
    pulses.map((p) => p.emotion),
    6,
  );

  // Build lookup of valence per emotion for subtle semantic chip tinting
  const valenceByEmotion = new Map<string, "positive" | "negative">();
  for (const p of pulses) {
    if (!valenceByEmotion.has(p.emotion)) {
      valenceByEmotion.set(p.emotion, p.valence);
    }
  }

  const daysSinceLastReview = latestReview?.created_at
    ? Math.floor(
        (new Date().getTime() - new Date(latestReview.created_at).getTime()) /
          (1000 * 60 * 60 * 24),
      )
    : null;

  return (
    <PageTransition>
      <div className="space-y-4">
        <PageHeader
          eyebrow={`Week ${latestReview?.week_number ?? 1}`}
          title="Trends"
          mode={mode}
          infoTitle="Spot patterns gently"
          infoBullets={[
            "Track your rolling 14-day EQ score and 30-day Positive Mood Ratio toward 80%.",
            "See your top recurring triggers and emotions without any guesswork.",
            "Run Weekly Living Calibration every 7 days to evolve your 30-Day Rewire Plan.",
          ]}
        />

        {/* Live EQ Score Ring + Mini Trend Chart */}
        <EqRing eq={eq} weeklyDelta={eqWeeklyDelta} />

        <section className="bento-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">EQ Trend</h2>
            <span className="text-xs text-ink-muted">
              {eqSnapshots.length} snapshot{eqSnapshots.length === 1 ? "" : "s"}
            </span>
          </div>
          <EqTrendChart snapshots={eqSnapshots} />
        </section>

        {/* Smooth 30-Day Positive Mood Ratio Chart */}
        <section className="bento-card p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink">
                30-Day Positive Mood Ratio
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Aim gently for the dashed 80% baseline.
              </p>
            </div>
            <span className="rounded-full bg-emerald-soft px-2.5 py-1 text-xs font-bold tabular-nums text-emerald">
              {ratioSeries.length > 0
                ? `${ratioSeries[ratioSeries.length - 1].ratio}%`
                : "—"}
            </span>
          </div>
          <MoodRatioChart points={ratioSeries} />
        </section>

        {/* Time-of-Day Pattern Heatmap */}
        <TimeHeatmap
          dayLabels={heatmap.dayLabels}
          rows={heatmap.rows}
          insight={heatmap.insight}
        />

        {/* Top 5 Recurring Triggers */}
        <section className="bento-card p-5">
          <div className="mb-3 flex items-center gap-2 text-coral">
            <Flame className="h-4 w-4" />
            <h2 className="text-sm font-semibold text-ink">
              <Define term="Trigger">Top 5 Triggers</Define>
            </h2>
          </div>

          {topTriggers.length > 0 ? (
            <div className="privacy-blur flex flex-wrap gap-2">
              {topTriggers.map((item) => (
                <span
                  key={item.label}
                  className="inline-flex items-center gap-1.5 rounded-full bg-coral-soft px-3 py-1.5 text-xs font-semibold text-coral"
                >
                  {item.label}
                  <span className="rounded-full bg-surface px-1.5 py-0.5 text-[10px] tabular-nums text-ink-muted">
                    {item.count}
                  </span>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-ink-muted">
              Add trigger tags on Mood Checks or Evening Check-Ins to surface
              recurring friction.
            </p>
          )}
        </section>

        {/* Top Emotions Breakdown */}
        <section className="bento-card p-5">
          <div className="mb-3 flex items-center gap-2 text-indigo">
            <Smile className="h-4 w-4" />
            <h2 className="text-sm font-semibold text-ink">Top Emotions</h2>
          </div>

          {topEmotions.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {topEmotions.map((item) => {
                const isPos = valenceByEmotion.get(item.label) === "positive";
                return (
                  <span
                    key={item.label}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
                      isPos
                        ? "bg-emerald-soft text-emerald"
                        : "bg-amber-soft text-amber"
                    }`}
                  >
                    {item.label}
                    <span className="rounded-full bg-surface px-1.5 py-0.5 text-[10px] tabular-nums text-ink-muted">
                      {item.count}
                    </span>
                  </span>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-ink-muted">
              Log Mood Checks to see your most frequent emotional states.
            </p>
          )}
        </section>

        {/* Level 3: Weekly Living Calibration */}
        <WeeklyCalibrationCard
          mode={mode}
          unlocked={effectiveLevel >= 3}
          activeDays={activeDays}
          requiredDays={LEVEL_THRESHOLDS[3]}
          daysSinceLastReview={daysSinceLastReview}
          initialScores={profile?.hrcm_scores ?? {}}
        />

        {/* Weekly Review History Cards */}
        <section className="bento-card p-5">
          <div className="mb-3 flex items-center gap-2 text-indigo">
            <Sparkles className="h-4 w-4" />
            <h2 className="text-sm font-semibold text-ink">
              Weekly Review History
            </h2>
          </div>

          {reviews.length === 0 ? (
            <p className="rounded-2xl bg-canvas px-4 py-5 text-center text-xs text-ink-muted">
              Your weekly living calibrations will appear here.
            </p>
          ) : (
            <div className="space-y-3">
              {reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-2xl border border-border-subtle bg-canvas p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-indigo">
                      Week {rev.week_number}
                    </p>
                    <span className="rounded-full bg-emerald-soft px-2.5 py-0.5 text-[11px] font-semibold text-emerald">
                      {Math.round(rev.positive_ratio * 100)}% positive
                    </span>
                  </div>
                  {rev.insights && (
                    <p className="privacy-blur mt-2 whitespace-pre-line text-xs leading-relaxed text-ink-secondary">
                      {rev.insights.replace(/\*\*/g, "")}
                    </p>
                  )}
                  {rev.top_triggers?.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {rev.top_triggers.map((t) => (
                        <span
                          key={t}
                          className="rounded-full bg-coral-soft px-2.5 py-0.5 text-[10px] font-semibold text-coral"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </PageTransition>
  );
}
