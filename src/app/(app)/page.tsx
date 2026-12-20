"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { Activity, Bell, Clock, Plus, Sparkles, Wind } from "lucide-react";
import { useAppData } from "@/components/app-data-provider";
import { ComingUpNextCard } from "@/components/coming-up-next-card";
import { Define } from "@/components/define";
import { EqRing } from "@/components/eq-ring";
import { EveningCheckinCard } from "@/components/evening-checkin-card";
import { MilestoneToast } from "@/components/milestone-toast";
import { MorningQuestionCard } from "@/components/morning-question-card";
import { MorningReadCard } from "@/components/morning-read-card";
import { PageHeader } from "@/components/page-header";
import { PageTransition } from "@/components/page-transition";
import { SprintGraduationModal } from "@/components/sprint-graduation-modal";
import { TodayAdaptiveDeck } from "@/components/today-adaptive-deck";
import { ToughMomentPrime } from "@/components/tough-moment-prime";
import { XpBar } from "@/components/xp-bar";
import { cleanText } from "@/lib/clean-text";
import {
  getEffectiveLevel,
  getNextUnlockInfo,
  LEVEL_THRESHOLDS,
} from "@/lib/unlocks";

const emptySubscribe = () => () => {};

function formatShortTime(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export default function TodayPage() {
  const {
    mode,
    userId,
    profile,
    stats,
    eq,
    eqWeeklyDelta,
    milestone,
    todayPulses,
    pulses,
    latestCheckin,
    morningQuestion,
    loaded,
  } = useAppData();

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const effectiveLevel = getEffectiveLevel(profile);
  const nextUnlock = getNextUnlockInfo(profile);
  const activeDays = profile?.active_days ?? 0;
  const xpTotal = stats?.xp ?? profile?.xp ?? 0;
  const streakDays = stats?.streak_days ?? 0;

  const positiveCount = todayPulses.filter((p) => p.valence === "positive").length;
  const negativeCount = todayPulses.filter((p) => p.valence === "negative").length;

  const welcomeBackAt = stats?.welcome_back_at ?? null;
  const sprintStartDate = profile?.sprint_start_date ?? null;

  const { todayIso, todayLabel, showWelcomeBack, sprintDaysElapsed } = useMemo(() => {
    if (!mounted) {
      return {
        todayIso: "",
        todayLabel: "Today",
        showWelcomeBack: false,
        sprintDaysElapsed: 1,
      };
    }
    const now = new Date();
    const iso = now.toISOString().slice(0, 10);
    const label = new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
    }).format(now);
    const welcome = Boolean(
      welcomeBackAt &&
        now.getTime() - new Date(welcomeBackAt).getTime() <
          24 * 60 * 60 * 1000,
    );
    const elapsed = sprintStartDate
      ? Math.floor(
          (now.getTime() -
            new Date(`${sprintStartDate}T00:00:00Z`).getTime()) /
            (1000 * 60 * 60 * 24),
        ) + 1
      : 1;
    return {
      todayIso: iso,
      todayLabel: label,
      showWelcomeBack: welcome,
      sprintDaysElapsed: Math.max(1, elapsed),
    };
  }, [mounted, welcomeBackAt, sprintStartDate]);

  const isDay30Ready = Boolean(profile && sprintDaysElapsed >= 30);
  const morningReadDone = Boolean(todayIso && profile?.morning_read_date === todayIso);
  const morningQuestionDone = Boolean(morningQuestion?.answer);
  const eveningCheckinDone = Boolean(
    todayIso && latestCheckin?.created_at?.slice(0, 10) === todayIso,
  );

  const dailyRuleText = latestCheckin?.tomorrow_anchor
    ? cleanText(latestCheckin.tomorrow_anchor)
    : null;
  const groundingBelief = profile?.rfba_map?.new_beliefs?.[0]
    ? cleanText(profile.rfba_map.new_beliefs[0])
    : null;

  return (
    <PageTransition>
      {milestone && (
        <MilestoneToast
          mode={mode}
          userId={userId}
          milestoneKey={milestone.key}
          title={milestone.title}
          subtitle={milestone.subtitle}
        />
      )}

      {isDay30Ready && profile && (
        <SprintGraduationModal
          mode={mode}
          sprintNumber={profile.sprint_number ?? 1}
          currentPillar={profile.active_pillar ?? "Health"}
          day1={profile.sprint_day1_snapshot ?? {}}
          currentScores={profile.hrcm_scores ?? {}}
          currentEq={eq.score}
          autoOpen
        />
      )}

      <div className="space-y-4 pb-6">
        <PageHeader
          eyebrow={`${todayLabel} · Sprint ${profile?.sprint_number ?? 1} · Day ${sprintDaysElapsed}`}
          title="Today"
          mode={mode}
          infoTitle="Your daily rhythm"
          infoBullets={[
            "Cards adapt gently to your local time — Morning, Workday, or Evening.",
            "Completed habits collapse into clean green pills so Today stays calm.",
            "Tap the Eye button anytime to blur personal notes with Peek Shield.",
          ]}
        />

        {!loaded && !profile ? (
          <div className="space-y-3" aria-busy="true">
            <div className="bento-card h-24 animate-pulse" />
            <div className="bento-card h-36 animate-pulse" />
            <div className="bento-card h-40 animate-pulse" />
          </div>
        ) : (
          <>
            <XpBar xp={xpTotal} streakDays={streakDays} />
            <EqRing eq={eq} weeklyDelta={eqWeeklyDelta} />

            <TodayAdaptiveDeck
              showWelcomeBack={showWelcomeBack}
              items={[
                {
                  id: "daily_rule",
                  label: "Daily Rule",
                  completed: false,
                  content: (
                    <section className="bento-card p-5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-indigo">
                          <Sparkles className="h-4 w-4" />
                          <span className="text-xs font-semibold uppercase tracking-[0.12em]">
                            <Define term="Tomorrow's 1 Rule">
                              Tomorrow&apos;s 1 Rule
                            </Define>
                          </span>
                        </div>
                        <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[10px] font-semibold text-ink-muted">
                          {stats?.grace_days_remaining ?? 2} Grace
                        </span>
                      </div>
                      <p className="privacy-blur mt-2.5 text-lg font-semibold leading-snug tracking-tight text-ink">
                        {dailyRuleText ??
                          "Complete tonight's check-in to pin one simple rule for tomorrow."}
                      </p>
                      <div className="mt-3.5 flex flex-wrap gap-2">
                        <ToughMomentPrime
                          dailyRule={dailyRuleText}
                          groundingBelief={groundingBelief}
                        />
                        <Link
                          href="/calm"
                          prefetch={true}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-border-subtle bg-canvas px-4 text-xs font-semibold text-ink transition active:scale-95"
                        >
                          <Wind className="h-3.5 w-3.5 text-emerald" />
                          Solo Calm
                          {effectiveLevel < 3 && (
                            <span className="ml-0.5 rounded-full bg-surface-muted px-1.5 py-0.5 text-[9px] text-ink-muted">
                              Lvl 3
                            </span>
                          )}
                        </Link>
                      </div>
                    </section>
                  ),
                },
                {
                  id: "morning_read",
                  label: "Morning Read done",
                  completed: morningReadDone,
                  content: profile ? (
                    <MorningReadCard
                      profileId={profile.id}
                      rfba={profile.rfba_map ?? {}}
                      mode={mode}
                      currentXp={xpTotal}
                      initialSayYesDone={Boolean(
                        todayIso && profile.say_yes_date === todayIso,
                      )}
                      initialReadDone={morningReadDone}
                    />
                  ) : null,
                },
                {
                  id: "morning_question",
                  label: "Deep Question saved",
                  completed: morningQuestionDone,
                  content: (
                    <MorningQuestionCard
                      mode={mode}
                      unlocked={effectiveLevel >= 3}
                      activeDays={activeDays}
                      requiredDays={LEVEL_THRESHOLDS[3]}
                      initialQuestion={morningQuestion}
                    />
                  ),
                },
                {
                  id: "mood_block",
                  label: "Mood Checks",
                  completed: false,
                  content: (
                    <div className="space-y-3">
                      <section className="grid grid-cols-2 gap-3">
                        <div className="bento-card p-5">
                          <span className="inline-flex rounded-full bg-emerald-soft px-2.5 py-1 text-[11px] font-semibold text-emerald">
                            Positive
                          </span>
                          <p className="mt-3 text-3xl font-bold tracking-tight tabular-nums text-ink">
                            {positiveCount}
                          </p>
                          <p className="mt-0.5 text-xs text-ink-muted">Today</p>
                        </div>

                        <div className="bento-card p-5">
                          <span className="inline-flex rounded-full bg-coral-soft px-2.5 py-1 text-[11px] font-semibold text-coral">
                            Negative
                          </span>
                          <p className="mt-3 text-3xl font-bold tracking-tight tabular-nums text-ink">
                            {negativeCount}
                          </p>
                          <p className="mt-0.5 text-xs text-ink-muted">Today</p>
                        </div>
                      </section>

                      <div className="grid grid-cols-[1fr_auto] gap-2.5">
                        <Link
                          href="/pulse"
                          prefetch={true}
                          className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-ink px-4 text-sm font-semibold text-canvas transition active:scale-[0.99]"
                        >
                          <Plus className="h-4 w-4" strokeWidth={2.5} />
                          Log Mood Check
                        </Link>
                        <Link
                          href="/me/reminders"
                          prefetch={true}
                          aria-label="Mood Check Reminders"
                          className="flex min-h-[52px] items-center justify-center gap-1.5 rounded-2xl border border-border-subtle bg-surface px-4 text-xs font-semibold text-ink transition active:scale-[0.99]"
                        >
                          <Bell className="h-4 w-4 text-indigo" />
                          <span>Reminders</span>
                        </Link>
                      </div>
                    </div>
                  ),
                },
                {
                  id: "evening_checkin",
                  label: "Evening Check-In done",
                  completed: eveningCheckinDone,
                  content: (
                    <EveningCheckinCard
                      mode={mode}
                      positiveCount={positiveCount}
                      negativeCount={negativeCount}
                      latestCheckin={latestCheckin}
                    />
                  ),
                },
              ]}
            />

            {nextUnlock && <ComingUpNextCard info={nextUnlock} />}

            <section className="bento-card p-5">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-ink-secondary" />
                  <h2 className="text-sm font-semibold text-ink">
                    <Define term="Mood Check">Recent Mood Checks</Define>
                  </h2>
                </div>
                <span className="text-xs font-medium text-ink-muted">
                  {pulses.length} saved
                </span>
              </div>

              {pulses.length === 0 ? (
                <p className="rounded-2xl bg-canvas px-4 py-5 text-center text-sm text-ink-muted">
                  Your quick mood snapshots will appear here.
                </p>
              ) : (
                <ul className="divide-y divide-border-subtle">
                  {pulses.slice(0, 5).map((pulse) => {
                    const isPositive = pulse.valence === "positive";
                    return (
                      <li
                        key={pulse.id}
                        className="flex min-h-[52px] items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                              isPositive ? "bg-emerald" : "bg-coral"
                            }`}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-ink">
                              {cleanText(pulse.emotion)}
                            </p>
                            <p className="privacy-blur truncate text-xs text-ink-muted">
                              {cleanText(
                                pulse.note ?? pulse.trigger_tag ?? "Quick check",
                              )}
                            </p>
                          </div>
                        </div>
                        <span className="flex shrink-0 items-center gap-1 text-xs text-ink-muted">
                          <Clock className="h-3 w-3" />
                          {mounted ? formatShortTime(pulse.created_at) : "—"}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </PageTransition>
  );
}
