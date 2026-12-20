"use client";

import Link from "next/link";
import { ArrowRight, GitBranch, HeartPulse, Layers, Pencil, Wind } from "lucide-react";
import { useAppData } from "@/components/app-data-provider";
import { ConfidenceTransferCard } from "@/components/confidence-transfer-card";
import { Define } from "@/components/define";
import { PageHeader } from "@/components/page-header";
import { PageTransition } from "@/components/page-transition";
import { WinsVaultCard } from "@/components/wins-vault-card";
import { cleanText } from "@/lib/clean-text";
import { HRCM_PILLARS } from "@/lib/onboarding/constants";
import { getEffectiveLevel, LEVEL_THRESHOLDS } from "@/lib/unlocks";

function normalizeTenScale(score?: number) {
  if (score === undefined) return undefined;
  return score > 10 ? Math.round(score / 10) : score;
}

export default function BlueprintPage() {
  const { mode, userId, profile, wins, confidenceTransfers, loaded } =
    useAppData();
  const scores = profile?.hrcm_scores ?? {};
  const rfba = profile?.rfba_map ?? {};
  const effectiveLevel = getEffectiveLevel(profile);
  const activeDays = profile?.active_days ?? 0;

  return (
    <PageTransition>
      <div className="space-y-4 pb-6">
        <PageHeader
          eyebrow={`Plan v${profile?.version ?? 1}`}
          title="Blueprint"
          mode={mode}
          infoTitle="Your 30-day direction"
          infoBullets={[
            "See where your 4 Life Pillars stand from 0 to 10 right now.",
            "Stay locked onto one focus pillar for 30 days while protecting Health.",
            "Review and tweak your 30-Day Rewire Plan anytime from the Me tab.",
          ]}
        />

        {!loaded && !profile ? (
          <div className="space-y-3" aria-busy="true">
            <div className="bento-card h-28 animate-pulse" />
            <div className="bento-card h-44 animate-pulse" />
          </div>
        ) : (
          <>
            <section className="bento-card p-5">
              <div className="flex items-center gap-2 text-emerald">
                <Layers className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-[0.12em]">
                  Active 30-Day Focus
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold tracking-tight text-ink">
                {cleanText(profile?.active_pillar ?? "Choose your focus pillar")}
              </p>
              {rfba.result && (
                <p className="privacy-blur mt-1.5 text-sm leading-relaxed text-ink-secondary">
                  {cleanText(rfba.result)}
                </p>
              )}

              {rfba.health_maintenance && (
                <div className="mt-3 flex items-start gap-2.5 rounded-2xl bg-emerald-soft px-3.5 py-2.5">
                  <HeartPulse className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
                  <p className="privacy-blur text-xs font-medium leading-relaxed text-ink">
                    {cleanText(rfba.health_maintenance)}
                  </p>
                </div>
              )}
            </section>

            <div>
              <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
                <Define term="HRCM">4 Life Pillars</Define>
              </p>
              <section className="grid grid-cols-2 gap-3">
                {HRCM_PILLARS.map((pillar) => {
                  const val = normalizeTenScale(scores[pillar.key]);
                  const pct =
                    val !== undefined ? Math.min(100, Math.max(0, val * 10)) : 0;
                  return (
                    <div key={pillar.key} className="bento-card p-5">
                      <p className="text-xs font-semibold text-ink-muted">
                        {pillar.label}
                      </p>
                      <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-ink">
                        {val !== undefined ? val : "—"}
                        {val !== undefined && (
                          <span className="ml-0.5 text-xs font-medium text-ink-muted">
                            /10
                          </span>
                        )}
                      </p>
                      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className={`h-full rounded-full ${pillar.accentBg}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </section>
            </div>

            <section className="bento-card p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <GitBranch className="h-4 w-4 text-indigo" />
                  <h2 className="text-sm font-semibold text-ink">
                    <Define term="30-Day Rewire Plan">30-Day Rewire Plan</Define>
                  </h2>
                </div>
                <Link
                  href="/me"
                  prefetch={true}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-border-subtle bg-canvas px-3.5 text-xs font-semibold text-ink transition active:scale-95"
                >
                  <Pencil className="h-3 w-3" />
                  Edit
                </Link>
              </div>

              <div className="space-y-3">
                <div className="rounded-2xl border border-border-subtle bg-canvas px-4 py-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    30-Day Goal
                  </p>
                  <p className="privacy-blur mt-1 text-sm font-medium leading-relaxed text-ink">
                    {cleanText(rfba.result) || "Not mapped yet"}
                  </p>
                </div>

                <div className="rounded-2xl border border-border-subtle bg-canvas px-4 py-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Feelings Shift
                  </p>
                  <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-start gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {(rfba.old_feelings ?? []).map((item, i) => (
                        <span
                          key={`${item}-${i}`}
                          className="rounded-full bg-coral-soft px-2.5 py-1 text-[11px] font-medium text-coral"
                        >
                          {cleanText(item)}
                        </span>
                      ))}
                    </div>
                    <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-ink-muted" />
                    <div className="flex flex-wrap gap-1.5">
                      {(rfba.new_feelings ?? []).map((item, i) => (
                        <span
                          key={`${item}-${i}`}
                          className="rounded-full bg-emerald-soft px-2.5 py-1 text-[11px] font-medium text-emerald"
                        >
                          {cleanText(item)}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-border-subtle bg-canvas px-4 py-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Belief Shift
                  </p>
                  <div className="privacy-blur mt-2 space-y-2">
                    {(rfba.old_beliefs ?? []).map((belief, i) => (
                      <p
                        key={`${belief}-${i}`}
                        className="text-xs leading-snug text-ink-muted line-through decoration-coral/50"
                      >
                        {cleanText(belief)}
                      </p>
                    ))}
                    {(rfba.new_beliefs ?? []).map((belief, i) => (
                      <p
                        key={`${belief}-${i}`}
                        className="text-xs font-semibold leading-snug text-ink"
                      >
                        {cleanText(belief)}
                      </p>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-border-subtle bg-canvas px-4 py-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Daily Habits
                  </p>
                  {(rfba.daily_actions ?? []).length > 0 ? (
                    <ul className="privacy-blur mt-2 space-y-1.5">
                      {(rfba.daily_actions ?? []).map((action, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2.5 text-sm text-ink"
                        >
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald" />
                          <span>{cleanText(action)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-sm text-ink-muted">No daily habits yet.</p>
                  )}
                </div>
              </div>
            </section>

            <WinsVaultCard
              mode={mode}
              userId={userId}
              unlocked={effectiveLevel >= 2}
              activeDays={activeDays}
              requiredDays={LEVEL_THRESHOLDS[2]}
              initialWins={wins}
            />

            <ConfidenceTransferCard
              mode={mode}
              userId={userId}
              activePillar={profile?.active_pillar ?? "your focus pillar"}
              unlocked={effectiveLevel >= 3}
              activeDays={activeDays}
              requiredDays={LEVEL_THRESHOLDS[3]}
              initialTransfers={confidenceTransfers}
            />

            <Link
              href="/calm"
              prefetch={true}
              className="bento-card flex min-h-[60px] items-center justify-between gap-3 px-5 py-4 transition active:scale-[0.99]"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-soft text-emerald">
                  <Wind className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">Solo Calm Timer</p>
                  <p className="text-xs text-ink-secondary">
                    5 / 10 / 15-min silence practice
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[10px] font-semibold text-ink-muted">
                {effectiveLevel >= 3 ? "Open" : "Lvl 3"}
              </span>
            </Link>
          </>
        )}
      </div>
    </PageTransition>
  );
}
