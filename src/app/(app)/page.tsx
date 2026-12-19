import Link from "next/link";
import { Activity, Bell, Clock, Plus, Sparkles, Wind } from "lucide-react";
import { ComingUpNextCard } from "@/components/coming-up-next-card";
import { Define } from "@/components/define";
import { EqRing } from "@/components/eq-ring";
import { EveningCheckinCard } from "@/components/evening-checkin-card";
import { MilestoneToast } from "@/components/milestone-toast";
import { MorningQuestionCard } from "@/components/morning-question-card";
import { MorningReadCard } from "@/components/morning-read-card";
import { PageHeader } from "@/components/page-header";
import { PageTransition } from "@/components/page-transition";
import { XpBar } from "@/components/xp-bar";
import { getDashboardSnapshot } from "@/lib/data/queries";
import {
  getEffectiveLevel,
  getNextUnlockInfo,
  LEVEL_THRESHOLDS,
} from "@/lib/unlocks";

export const dynamic = "force-dynamic";

function formatShortTime(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export default async function TodayPage() {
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
  } = await getDashboardSnapshot();

  const xpTotal = stats?.xp ?? profile?.xp ?? 0;
  const streakDays = stats?.streak_days ?? 0;

  const effectiveLevel = getEffectiveLevel(profile);
  const nextUnlock = getNextUnlockInfo(profile);
  const activeDays = profile?.active_days ?? 0;

  const positiveCount = todayPulses.filter((p) => p.valence === "positive").length;
  const negativeCount = todayPulses.filter((p) => p.valence === "negative").length;
  const todayIso = new Date().toISOString().slice(0, 10);
  const todayLabel = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(new Date());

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
      <div className="space-y-4">
        <PageHeader
          eyebrow={todayLabel}
          title="Today"
          mode={mode}
          infoTitle="Your daily rhythm"
          infoBullets={[
            "Start each morning with your 1-minute Morning Read and say yes to today.",
            "Tap + or visit Mood Check every ~3 hours to notice shifts before they snowball.",
            "Close the night with a quick voice or text check-in to set Tomorrow's 1 Rule.",
          ]}
        />

        {/* Animated XP Bar + Live EQ Score */}
        <XpBar xp={xpTotal} streakDays={streakDays} />
        <EqRing eq={eq} weeklyDelta={eqWeeklyDelta} />

        {/* Pinned Tomorrow's 1 Rule */}
        <section className="bento-card p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-indigo">
              <Sparkles className="h-4 w-4" />
              <span className="text-xs font-semibold uppercase tracking-[0.12em]">
                <Define term="Tomorrow's 1 Rule">Tomorrow&apos;s 1 Rule</Define>
              </span>
            </div>
            <span className="rounded-full bg-indigo-soft px-2.5 py-0.5 text-[10px] font-semibold text-indigo">
              Level {profile?.level ?? 1} · {profile?.xp ?? 0} XP
            </span>
          </div>
          <p className="mt-2.5 text-lg font-semibold leading-snug tracking-tight text-ink">
            {latestCheckin?.tomorrow_anchor ??
              "Complete tonight's check-in to pin one simple rule for tomorrow."}
          </p>
        </section>

        {/* Level 1: Morning Read Card */}
        {profile && (
          <MorningReadCard
            profileId={profile.id}
            rfba={profile.rfba_map ?? {}}
            mode={mode}
            currentXp={profile.xp ?? 0}
            initialSayYesDone={profile.say_yes_date === todayIso}
            initialReadDone={profile.morning_read_date === todayIso}
          />
        )}

        {/* Quick Level 3 Chip: Solo Calm Timer */}
        <div className="flex flex-wrap gap-2">
          <Link
            href="/calm"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-4 text-xs font-semibold text-ink transition active:scale-95"
          >
            <Wind className="h-3.5 w-3.5 text-emerald" />
            Solo Calm Timer
            {effectiveLevel < 3 && (
              <span className="ml-1 rounded-full bg-surface-muted px-1.5 py-0.5 text-[9px] text-ink-muted">
                Lvl 3
              </span>
            )}
          </Link>
        </div>

        {/* Coming Up Next Progress Card */}
        {nextUnlock && <ComingUpNextCard info={nextUnlock} />}

        {/* Level 3: Morning Deep Question */}
        <MorningQuestionCard
          mode={mode}
          unlocked={effectiveLevel >= 3}
          activeDays={activeDays}
          requiredDays={LEVEL_THRESHOLDS[3]}
          initialQuestion={morningQuestion}
        />

        {/* Today's Mood Check Ratio + Fast CTA */}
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
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-ink px-4 text-sm font-semibold text-canvas transition active:scale-[0.99]"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            Log Mood Check
          </Link>
          <Link
            href="/me/reminders"
            aria-label="Mood Check Reminders"
            className="flex min-h-[52px] items-center justify-center gap-1.5 rounded-2xl border border-border-subtle bg-surface px-4 text-xs font-semibold text-ink transition active:scale-[0.99]"
          >
            <Bell className="h-4 w-4 text-indigo" />
            <span>Reminders</span>
          </Link>
        </div>

        {/* Level 1: Evening Check-In */}
        <EveningCheckinCard
          mode={mode}
          positiveCount={positiveCount}
          negativeCount={negativeCount}
          latestCheckin={latestCheckin}
        />

        {/* Recent Mood Checks */}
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
                          {pulse.emotion}
                        </p>
                        <p className="truncate text-xs text-ink-muted">
                          {pulse.note ?? pulse.trigger_tag ?? "Quick check"}
                        </p>
                      </div>
                    </div>
                    <span className="flex shrink-0 items-center gap-1 text-xs text-ink-muted">
                      <Clock className="h-3 w-3" />
                      {formatShortTime(pulse.created_at)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </PageTransition>
  );
}
