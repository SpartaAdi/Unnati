"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, Wind } from "lucide-react";
import { useAppData } from "@/components/app-data-provider";
import { EveningCheckinCard } from "@/components/evening-checkin-card";
import { FocusForTomorrowCard } from "@/components/focus-for-tomorrow-card";
import { MilestoneToast } from "@/components/milestone-toast";
import { MoodProgressRing } from "@/components/mood-progress-ring";
import { MoodReflectionHistory } from "@/components/mood-reflection-history";
import { MorningQuestionCard } from "@/components/morning-question-card";
import { MorningReadCard } from "@/components/morning-read-card";
import { PageHeader } from "@/components/page-header";
import { PageTransition } from "@/components/page-transition";
import { SprintGraduationModal } from "@/components/sprint-graduation-modal";
import {
  TodayAdaptiveDeck,
  type AdaptiveItem,
} from "@/components/today-adaptive-deck";
import { ToughMomentPrime } from "@/components/tough-moment-prime";
import { cleanText } from "@/lib/clean-text";
import { getLevelInfo } from "@/lib/gamification";
import {
  getEffectiveLevel,
  getNextUnlockInfo,
  LEVEL_THRESHOLDS,
} from "@/lib/unlocks";

const emptySubscribe = () => () => {};

function getGreeting(hour: number): string {
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 18) return "Good afternoon";
  return "Good evening";
}

export default function TodayPage() {
  const {
    mode,
    userId,
    profile,
    stats,
    eq,
    milestone,
    todayPulses,
    latestCheckin,
    morningQuestion,
    reminderSlots,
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
  const xpLevel = getLevelInfo(xpTotal);

  const positiveCount = todayPulses.filter((p) => p.valence === "positive").length;
  const negativeCount = todayPulses.filter((p) => p.valence === "negative").length;
  const dailySlotGoal = Math.max(1, reminderSlots.length || 5);

  const welcomeBackAt = stats?.welcome_back_at ?? null;
  const sprintStartDate = profile?.sprint_start_date ?? null;

  const { todayIso, greeting, dateLabel, showWelcomeBack, sprintDaysElapsed } =
    useMemo(() => {
      if (!mounted) {
        return {
          todayIso: "",
          greeting: "Today",
          dateLabel: "Sprint 1",
          showWelcomeBack: false,
          sprintDaysElapsed: 1,
        };
      }
      const now = new Date();
      const iso = now.toISOString().slice(0, 10);
      const dayLabel = new Intl.DateTimeFormat("en-US", {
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
        greeting: getGreeting(now.getHours()),
        dateLabel: dayLabel,
        showWelcomeBack: welcome,
        sprintDaysElapsed: Math.max(1, elapsed),
      };
    }, [mounted, welcomeBackAt, sprintStartDate]);

  const isDay30Ready = Boolean(profile && sprintDaysElapsed >= 30);
  const morningReadDone = Boolean(
    todayIso && profile?.morning_read_date === todayIso,
  );
  const morningQuestionDone = Boolean(morningQuestion?.answer);
  const eveningCheckinDone = Boolean(
    todayIso && latestCheckin?.created_at?.slice(0, 10) === todayIso,
  );

  const focusText = latestCheckin?.tomorrow_anchor
    ? cleanText(latestCheckin.tomorrow_anchor)
    : null;
  const focusIsCustom = Boolean(latestCheckin?.tomorrow_anchor_custom);
  const groundingBelief = profile?.rfba_map?.new_beliefs?.[0]
    ? cleanText(profile.rfba_map.new_beliefs[0])
    : null;

  const focusActions = (
    <div className="flex flex-wrap gap-2">
      <ToughMomentPrime
        dailyRule={focusText}
        groundingBelief={groundingBelief}
      />
      {effectiveLevel >= 3 && (
        <Link
          href="/calm"
          prefetch={true}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-border-subtle bg-canvas px-4 text-xs font-semibold text-ink transition active:scale-95"
        >
          <Wind className="h-3.5 w-3.5 text-emerald" />
          Solo Calm
        </Link>
      )}
    </div>
  );

  const deckItems: AdaptiveItem[] = [
    ...(profile
      ? [
          {
            id: "morning_read" as const,
            label: "Morning Read",
            subtitle: "Feel, Remember, Do",
            doneLabel: "Morning Read done",
            completed: morningReadDone,
            content: (
              <MorningReadCard
                profileId={profile.id}
                rfba={profile.rfba_map ?? {}}
                mode={mode}
                currentXp={xpTotal}
                initialReadDone={morningReadDone}
              />
            ),
          },
        ]
      : []),
    // Strictly hidden until Level 3 is unlocked
    ...(effectiveLevel >= 3
      ? [
          {
            id: "morning_question" as const,
            label: "Morning Deep Question",
            subtitle: "1 quiet perspective prompt for today",
            doneLabel: "Deep Question saved",
            completed: morningQuestionDone,
            content: (
              <MorningQuestionCard
                mode={mode}
                unlocked={true}
                activeDays={activeDays}
                requiredDays={LEVEL_THRESHOLDS[3]}
                initialQuestion={morningQuestion}
              />
            ),
          },
        ]
      : []),
    {
      id: "workday_focus",
      label: "Today's 1 Focus",
      subtitle: focusText
        ? focusText
        : "One small rule from last night's check-in",
      doneLabel: "Focus practiced",
      completed: false,
      content: (
        <FocusForTomorrowCard mode={mode} latestCheckin={latestCheckin}>
          {focusActions}
        </FocusForTomorrowCard>
      ),
    },
    {
      id: "evening_checkin",
      label: "Evening Check-In",
      subtitle: "Wrap up in 2 lines and set tomorrow's focus",
      doneLabel: "Evening Check-In done",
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
  ];

  // On desktop, Today's 1 Focus lives permanently in the right rail, so left column focuses on active habits.
  const desktopDeckItems = deckItems.filter((item) => item.id !== "workday_focus");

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

      <div className="space-y-4 pb-6 lg:space-y-6">
        <PageHeader
          eyebrow={dateLabel}
          title={greeting}
          compactTitle
          mode={mode}
          meta={
            <Link
              href="/me#growth-center"
              prefetch={true}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-3 py-1 text-[11px] font-semibold text-ink-secondary transition hover:text-ink active:scale-95 lg:hidden"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald" />
              Level {xpLevel.level} · {xpLevel.name}
            </Link>
          }
          infoTitle="Your calm daily space"
          infoBullets={[
            "Only one habit opens at a time based on the time of day.",
            "Tap the center + button anytime to log a Mood Check with reflection.",
            "Completed habits tuck neatly into green check pills below.",
          ]}
        />

        {!loaded && !profile ? (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.85fr)_minmax(320px,1fr)]" aria-busy="true">
            <div className="bento-card h-56 animate-pulse" />
            <div className="space-y-4">
              <div className="bento-card h-32 animate-pulse" />
              <div className="bento-card h-28 animate-pulse" />
            </div>
          </div>
        ) : (
          <>
            {/* MOBILE LAYOUT (< lg): unchanged calm single-column experience */}
            <div className="space-y-4 lg:hidden">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {focusText ? (
                  <div className="min-w-0 flex-1 rounded-2xl border border-indigo/20 bg-indigo-soft px-3.5 py-2">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-indigo">
                      Today&apos;s 1 Focus ·{" "}
                      <span className={focusIsCustom ? "text-emerald" : "text-indigo"}>
                        {focusIsCustom ? "Custom focus" : "Suggested by Unnati"}
                      </span>
                    </p>
                    <p className="privacy-blur truncate text-xs font-semibold text-ink">
                      {focusText}
                    </p>
                  </div>
                ) : (
                  <span className="text-xs font-medium text-ink-muted">
                    Use <strong className="font-semibold text-ink">+</strong> below
                    for quick mood checks
                  </span>
                )}

                <span className="shrink-0 rounded-full border border-border-subtle bg-surface px-3 py-1.5 text-[11px] font-semibold tabular-nums text-ink-secondary">
                  {todayPulses.length}/{dailySlotGoal} mood check
                  {dailySlotGoal === 1 ? "" : "s"}
                </span>
              </div>

              <TodayAdaptiveDeck
                showWelcomeBack={showWelcomeBack}
                items={deckItems}
              />

              <MoodReflectionHistory pulses={todayPulses} />
            </div>

            {/* DESKTOP LAYOUT (>= lg): 2-Column 65% / 35% Grid */}
            <div className="hidden lg:grid lg:grid-cols-[minmax(0,1.85fr)_minmax(320px,1fr)] lg:items-start lg:gap-6">
              <div className="space-y-4">
                <TodayAdaptiveDeck
                  showWelcomeBack={showWelcomeBack}
                  items={desktopDeckItems}
                />
              </div>

              <aside className="space-y-4">
                <FocusForTomorrowCard mode={mode} latestCheckin={latestCheckin}>
                  {focusActions}
                </FocusForTomorrowCard>

                <MoodProgressRing
                  completed={todayPulses.length}
                  goal={dailySlotGoal}
                  positiveCount={positiveCount}
                  negativeCount={negativeCount}
                />

                <MoodReflectionHistory pulses={todayPulses} />
              </aside>
            </div>

            {/* Single subtle borderless unlock link at very bottom */}
            {nextUnlock && (
              <div className="pt-3 text-center lg:text-left">
                <Link
                  href="/me#growth-center"
                  prefetch={true}
                  className="inline-flex min-h-[44px] items-center gap-1 text-xs font-medium text-ink-muted transition hover:text-ink"
                >
                  <span>
                    Level {effectiveLevel} · {nextUnlock.tools.length} more tool
                    {nextUnlock.tools.length === 1 ? "" : "s"} unlock in{" "}
                    {nextUnlock.remainingDays} day
                    {nextUnlock.remainingDays === 1 ? "" : "s"}
                  </span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            )}
          </>
        )}
      </div>
    </PageTransition>
  );
}
