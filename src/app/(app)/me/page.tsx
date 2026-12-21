"use client";

import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  Compass,
  Cpu,
  Eye,
  HeartPulse,
  Layers,
  LogIn,
  LogOut,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { clearAppDataCache, useAppData } from "@/components/app-data-provider";
import { Define } from "@/components/define";
import { EvolutionTimeline } from "@/components/evolution-timeline";
import { ExportJourneyButton } from "@/components/export-journey-button";
import { GrowthCenterCard } from "@/components/growth-center-card";
import { LifePillarsCard } from "@/components/life-pillars-card";
import { PageHeader } from "@/components/page-header";
import { PageTransition } from "@/components/page-transition";
import { RfbaEditor } from "@/components/rfba-editor";
import { SearchableGlossary } from "@/components/searchable-glossary";
import { SprintGraduationModal } from "@/components/sprint-graduation-modal";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { UnlockAllToggle } from "@/components/unlock-all-toggle";
import { signOut } from "@/lib/auth/actions";
import { cleanText } from "@/lib/clean-text";

export default function MePage() {
  const {
    mode,
    email,
    profile,
    stats,
    eq,
    wins,
    checkins,
    reviews,
    evolution,
    usage,
    loaded,
  } = useAppData();

  const rfba = profile?.rfba_map ?? {};
  const xpTotal = stats?.xp ?? profile?.xp ?? 0;
  const streakDays = stats?.streak_days ?? 0;
  const archivedSprints = profile?.archived_sprints ?? [];

  return (
    <PageTransition>
      <div className="space-y-4 pb-6 lg:space-y-6">
        <PageHeader
          eyebrow={`Dossier v${profile?.version ?? 1}`}
          title="Me"
          mode={mode}
          infoTitle="Your personal dossier"
          infoBullets={[
            "Read your strengths, top 3 patterns, root beliefs, and blind spots anytime.",
            "Edit your 30-Day Rewire Plan whenever real life shifts.",
            "Switch Light/Dark theme, replay the App Tour, and track AI usage under Settings.",
          ]}
        />

        {!loaded && !profile ? (
          <div className="space-y-3" aria-busy="true">
            <div className="bento-card h-24 animate-pulse" />
            <div className="bento-card h-32 animate-pulse" />
          </div>
        ) : (
          <div className="space-y-4 lg:space-y-6">
            <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
              <GrowthCenterCard
                profile={profile}
                xp={xpTotal}
                streakDays={streakDays}
              />

              <LifePillarsCard
                scores={profile?.hrcm_scores ?? {}}
                evolution={evolution}
                activePillar={profile?.active_pillar}
              />
            </div>

            <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
            {/* 30-Day Focus Pillar */}
            <section className="bento-card p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-emerald">
                  <Layers className="h-4 w-4" />
                  <span className="text-xs font-semibold uppercase tracking-[0.12em]">
                    30-Day Focus Pillar
                  </span>
                </div>
                <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-semibold text-ink-secondary">
                  v{profile?.version ?? 1}
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold tracking-tight text-ink">
                {cleanText(profile?.active_pillar ?? "Unassigned")}
              </p>
              {rfba.health_maintenance && (
                <div className="mt-3 flex items-start gap-2.5 rounded-2xl bg-emerald-soft px-3.5 py-2.5">
                  <HeartPulse className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
                  <p className="text-xs font-medium leading-relaxed text-ink">
                    {cleanText(rfba.health_maintenance)}
                  </p>
                </div>
              )}
            </section>

            <section className="bento-card p-5">
              <div className="mb-3 flex items-center gap-2 text-emerald">
                <ShieldCheck className="h-4 w-4" />
                <h2 className="text-sm font-semibold text-ink">Strengths</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {(profile?.strengths?.length
                  ? profile.strengths
                  : ["No strengths recorded yet"]
                ).map((item, i) => (
                  <span
                    key={`${item}-${i}`}
                    className="rounded-full bg-emerald-soft px-3 py-1.5 text-xs font-semibold text-emerald"
                  >
                    {cleanText(item)}
                  </span>
                ))}
              </div>
            </section>
            </div>

            <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
            <section className="bento-card p-5">
              <div className="mb-3 flex items-center gap-2 text-amber">
                <AlertTriangle className="h-4 w-4" />
                <h2 className="text-sm font-semibold text-ink">
                  Top 3 Patterns Holding Me Back
                </h2>
              </div>
              <div className="space-y-2">
                {(profile?.top_patterns?.length
                  ? profile.top_patterns
                  : ["Complete onboarding to surface your top 3 patterns."]
                ).map((pattern, idx) => (
                  <div
                    key={`${pattern}-${idx}`}
                    className="flex items-start gap-3 rounded-2xl bg-amber-soft px-3.5 py-3"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber text-[11px] font-bold text-white">
                      {idx + 1}
                    </span>
                    <p className="privacy-blur text-sm font-medium leading-snug text-ink">
                      {cleanText(pattern)}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="bento-card p-5">
              <div className="mb-3 flex items-center gap-2 text-coral">
                <ShieldAlert className="h-4 w-4" />
                <h2 className="text-sm font-semibold text-ink">
                  <Define term="Root Belief">Root Limiting Beliefs</Define>
                </h2>
              </div>
              <div className="space-y-2">
                {(profile?.root_beliefs?.length
                  ? profile.root_beliefs
                  : ["Complete onboarding to uncover root beliefs."]
                ).map((belief, idx) => (
                  <p
                    key={`${belief}-${idx}`}
                    className="privacy-blur rounded-2xl bg-coral-soft px-3.5 py-3 text-sm font-medium leading-snug text-ink"
                  >
                    {cleanText(belief)}
                  </p>
                ))}
              </div>
            </section>

            <section className="bento-card p-5 lg:col-span-2">
              <div className="mb-3 flex items-center gap-2 text-indigo">
                <Eye className="h-4 w-4" />
                <h2 className="text-sm font-semibold text-ink">
                  <Define term="Blind Spot">Blind Spots</Define>
                </h2>
              </div>
              <div className="space-y-2">
                {(profile?.blind_spots?.length
                  ? profile.blind_spots
                  : ["Complete onboarding to surface blind spots."]
                ).map((spot, idx) => (
                  <p
                    key={`${spot}-${idx}`}
                    className="privacy-blur rounded-2xl bg-indigo-soft px-3.5 py-3 text-sm font-medium leading-snug text-ink"
                  >
                    {cleanText(spot)}
                  </p>
                ))}
              </div>
            </section>
            </div>

            <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
            {profile && (
              <RfbaEditor profileId={profile.id} initialMap={rfba} mode={mode} />
            )}

            <div className="space-y-4 lg:space-y-6">
              <EvolutionTimeline entries={evolution} />

            {archivedSprints.length > 0 && (
              <section className="bento-card space-y-3 p-5">
                <h2 className="text-sm font-semibold text-ink">
                  Archived Sprints
                </h2>
                {archivedSprints.map((arch) => (
                  <div
                    key={`${arch.sprint_number}-${arch.end_date}`}
                    className="rounded-2xl border border-border-subtle bg-canvas p-4"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-ink">
                        Sprint {arch.sprint_number} · {cleanText(arch.pillar)}
                      </p>
                      <span className="text-[11px] text-ink-muted">
                        {arch.start_date} → {arch.end_date}
                      </span>
                    </div>
                    {arch.review_bullets?.length > 0 && (
                      <ul className="privacy-blur mt-2 space-y-1 text-[11px] text-ink-secondary">
                        {arch.review_bullets.map((b, i) => (
                          <li key={i}>• {cleanText(b)}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </section>
            )}
            </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-6">
              <SearchableGlossary />

              <div className="space-y-4 lg:space-y-6">
            <section id="settings" className="bento-card space-y-5 p-5">
              <div>
                <h2 className="text-sm font-semibold text-ink">Settings</h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Appearance, unlocks, reminders &amp; AI spend monitor.
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Appearance
                </p>
                <ThemeSwitcher />
              </div>

              {profile && (
                <UnlockAllToggle
                  profileId={profile.id}
                  mode={mode}
                  initialValue={Boolean(profile.unlock_all_override)}
                />
              )}

              <div className="rounded-2xl border border-border-subtle bg-canvas p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-indigo">
                    <Cpu className="h-4 w-4" />
                    <p className="text-xs font-semibold uppercase tracking-wider">
                      AI Usage Monitor
                    </p>
                  </div>
                  <span className="text-xs font-bold tabular-nums text-ink">
                    ~${usage.estimatedCostUsd.toFixed(4)}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-surface p-2.5">
                    <p className="text-lg font-bold tabular-nums text-ink">
                      {usage.totalCalls}
                    </p>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                      Calls
                    </p>
                  </div>
                  <div className="rounded-xl bg-surface p-2.5">
                    <p className="text-lg font-bold tabular-nums text-ink">
                      {usage.inputTokens.toLocaleString()}
                    </p>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                      In tok
                    </p>
                  </div>
                  <div className="rounded-xl bg-surface p-2.5">
                    <p className="text-lg font-bold tabular-nums text-ink">
                      {usage.outputTokens.toLocaleString()}
                    </p>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                      Out tok
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid gap-2.5">
                <Link
                  href="/me/reminders"
                  prefetch={true}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-border-subtle bg-canvas px-4 text-sm font-semibold text-ink transition active:scale-[0.99]"
                >
                  <Bell className="h-4 w-4 text-emerald" />
                  Mood Check Reminders
                </Link>

                <Link
                  href="/tour?next=/me"
                  prefetch={true}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-border-subtle bg-canvas px-4 text-sm font-semibold text-ink transition active:scale-[0.99]"
                >
                  <Compass className="h-4 w-4 text-indigo" />
                  Replay App Tour
                </Link>

                <Link
                  href="/onboarding?retake=1"
                  prefetch={true}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-border-subtle bg-canvas px-4 text-sm font-semibold text-ink transition active:scale-[0.99]"
                >
                  <RotateCcw className="h-4 w-4" />
                  Retake Diagnostic
                </Link>

                {profile && (
                  <SprintGraduationModal
                    mode={mode}
                    sprintNumber={profile.sprint_number ?? 1}
                    currentPillar={profile.active_pillar ?? "Health"}
                    day1={profile.sprint_day1_snapshot ?? {}}
                    currentScores={profile.hrcm_scores ?? {}}
                    currentEq={eq.score}
                    triggerLabel="Preview Graduation"
                  />
                )}

                <ExportJourneyButton
                  profile={profile}
                  wins={wins}
                  checkins={checkins}
                  reviews={reviews}
                />
              </div>
            </section>

            <section className="bento-card p-5">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-surface-muted text-lg font-bold text-ink">
                  {(email?.[0] ?? "U").toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">
                    {email ?? "Preview Workspace"}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {mode === "live"
                      ? "Session saved on this device"
                      : "Preview mode"}
                  </p>
                </div>
              </div>

              <div className="mt-4">
                {mode === "live" && email ? (
                  <form
                    action={signOut}
                    onSubmit={() => {
                      clearAppDataCache();
                    }}
                  >
                    <button
                      type="submit"
                      className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-border-subtle bg-surface px-4 text-sm font-semibold text-ink-secondary transition active:scale-[0.99]"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign out
                    </button>
                  </form>
                ) : (
                  <Link
                    href="/login"
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-ink px-4 text-sm font-semibold text-canvas transition active:scale-[0.99]"
                  >
                    <LogIn className="h-4 w-4" />
                    Sign in with Supabase
                  </Link>
                )}
              </div>
            </section>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
