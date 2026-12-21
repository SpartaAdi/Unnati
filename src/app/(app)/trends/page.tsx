"use client";

import { useMemo, useSyncExternalStore } from "react";
import { Flame, Smile, Sparkles } from "lucide-react";
import { useAppData } from "@/components/app-data-provider";
import { Define } from "@/components/define";
import { EqRing } from "@/components/eq-ring";
import { LifePillarsCard } from "@/components/life-pillars-card";
import { PageHeader } from "@/components/page-header";
import { PageTransition } from "@/components/page-transition";
import { TimeHeatmap } from "@/components/time-heatmap";
import { EqTrendChart, MoodRatioChart } from "@/components/trends-charts";
import { WeeklyCalibrationCard } from "@/components/weekly-calibration-card";
import { cleanText } from "@/lib/clean-text";
import {
  build30DayRatioSeries,
  computeTimeOfDayHeatmap,
  getTopCounts,
} from "@/lib/gamification";
import { getEffectiveLevel } from "@/lib/unlocks";

const emptySubscribe = () => () => {};

export default function TrendsPage() {
  const {
    mode,
    eq,
    eqWeeklyDelta,
    eqSnapshots,
    reviews,
    latestReview,
    pulses,
    profile,
    evolution,
    reminderSlots,
    loaded,
  } = useAppData();

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const effectiveLevel = getEffectiveLevel(profile);

  const { ratioSeries, heatmap, topTriggers, topEmotions, valenceByEmotion } =
    useMemo(() => {
      const valenceMap = new Map<string, "positive" | "negative">();
      for (const p of pulses) {
        if (!valenceMap.has(p.emotion)) {
          valenceMap.set(p.emotion, p.valence);
        }
      }
      return {
        ratioSeries: build30DayRatioSeries(pulses),
        heatmap: computeTimeOfDayHeatmap(pulses, reminderSlots),
        topTriggers: getTopCounts(
          pulses.map((p) => p.trigger_tag),
          5,
        ),
        topEmotions: getTopCounts(
          pulses.map((p) => p.emotion),
          6,
        ),
        valenceByEmotion: valenceMap,
      };
    }, [pulses, reminderSlots]);

  const latestReviewCreatedAt = latestReview?.created_at ?? null;
  const daysSinceLastReview = useMemo(() => {
    if (!mounted || !latestReviewCreatedAt) return null;
    return Math.floor(
      (new Date().getTime() - new Date(latestReviewCreatedAt).getTime()) /
        (1000 * 60 * 60 * 24),
    );
  }, [mounted, latestReviewCreatedAt]);

  return (
    <PageTransition>
      <div className="space-y-4 pb-6 lg:space-y-6">
        <PageHeader
          eyebrow={`Week ${latestReview?.week_number ?? 1}`}
          title="Trends"
          mode={mode}
          infoTitle="Spot patterns gently"
          infoBullets={[
            "Watch your EQ score and positive mood ratio grow as mood checks add up.",
            "Re-score your 4 Life Pillars every Sunday in your Weekly Review.",
            "Charts appear automatically once there is enough real data to plot.",
          ]}
        />

        {!loaded && !profile ? (
          <div className="space-y-3" aria-busy="true">
            <div className="bento-card h-36 animate-pulse" />
            <div className="bento-card h-44 animate-pulse" />
          </div>
        ) : (
          <div className="space-y-4 lg:space-y-6">
            <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
              <EqRing eq={eq} weeklyDelta={eqWeeklyDelta} />

              {/* Life Pillars + Sunday Weekly Progress Chart */}
              <LifePillarsCard
                scores={profile?.hrcm_scores ?? {}}
                evolution={evolution}
                activePillar={profile?.active_pillar}
              />
            </div>

            {/* Hide empty charts until populated; show 1 calm sentence instead */}
            {pulses.length === 0 ? (
              <p className="bento-card px-5 py-4 text-center text-xs leading-relaxed text-ink-muted">
                Log a few Mood Checks using the + button and your calm trend
                charts will appear here.
              </p>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
                {eqSnapshots.length >= 2 && (
                  <section className="bento-card p-5">
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-ink">EQ Trend</h2>
                      <span className="text-xs text-ink-muted">
                        {eqSnapshots.length} snapshots
                      </span>
                    </div>
                    <EqTrendChart snapshots={eqSnapshots} />
                  </section>
                )}

                {ratioSeries.length > 0 && (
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
                        {ratioSeries[ratioSeries.length - 1].ratio}%
                      </span>
                    </div>
                    <MoodRatioChart points={ratioSeries} />
                  </section>
                )}

                <TimeHeatmap
                  dayLabels={heatmap.dayLabels}
                  rows={heatmap.rows}
                  insight={cleanText(heatmap.insight)}
                />

                {topTriggers.length > 0 && (
                  <section className="bento-card p-5">
                    <div className="mb-3 flex items-center gap-2 text-coral">
                      <Flame className="h-4 w-4" />
                      <h2 className="text-sm font-semibold text-ink">
                        <Define term="Trigger">Top 5 Triggers</Define>
                      </h2>
                    </div>
                    <div className="privacy-blur flex flex-wrap gap-2">
                      {topTriggers.map((item) => (
                        <span
                          key={item.label}
                          className="inline-flex items-center gap-1.5 rounded-full bg-coral-soft px-3 py-1.5 text-xs font-semibold text-coral"
                        >
                          {cleanText(item.label)}
                          <span className="rounded-full bg-surface px-1.5 py-0.5 text-[11px] tabular-nums text-ink-muted">
                            {item.count}
                          </span>
                        </span>
                      ))}
                    </div>
                  </section>
                )}

                {topEmotions.length > 0 && (
                  <section className="bento-card p-5">
                    <div className="mb-3 flex items-center gap-2 text-indigo">
                      <Smile className="h-4 w-4" />
                      <h2 className="text-sm font-semibold text-ink">
                        Top Emotions
                      </h2>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {topEmotions.map((item) => {
                        const isPos =
                          valenceByEmotion.get(item.label) === "positive";
                        return (
                          <span
                            key={item.label}
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
                              isPos
                                ? "bg-emerald-soft text-emerald"
                                : "bg-amber-soft text-amber"
                            }`}
                          >
                            {cleanText(item.label)}
                            <span className="rounded-full bg-surface px-1.5 py-0.5 text-[11px] tabular-nums text-ink-muted">
                              {item.count}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  </section>
                )}
              </div>
            )}

            {/* Sunday Weekly Review + History */}
            {(effectiveLevel >= 3 || reviews.length > 0) && (
              <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
                {effectiveLevel >= 3 && (
                  <WeeklyCalibrationCard
                    mode={mode}
                    unlocked={true}
                    daysSinceLastReview={daysSinceLastReview}
                    initialScores={profile?.hrcm_scores ?? {}}
                  />
                )}

                {reviews.length > 0 && (
                  <section className="bento-card p-5">
                    <div className="mb-3 flex items-center gap-2 text-indigo">
                      <Sparkles className="h-4 w-4" />
                      <h2 className="text-sm font-semibold text-ink">
                        Weekly Review History
                      </h2>
                    </div>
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
                              {cleanText(rev.insights)}
                            </p>
                          )}
                          {rev.top_triggers?.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                              {rev.top_triggers.map((t, i) => (
                                <span
                                  key={`${t}-${i}`}
                                  className="rounded-full bg-coral-soft px-2.5 py-0.5 text-[11px] font-semibold text-coral"
                                >
                                  {cleanText(t)}
                                </span>
                              ))}
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
