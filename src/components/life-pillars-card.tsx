"use client";

import { Compass } from "lucide-react";
import { Define } from "@/components/define";
import { HRCM_PILLARS } from "@/lib/onboarding/constants";
import type { HrcmScores, ProfileEvolutionEntry } from "@/types/database";

const PILLAR_COLORS: Record<string, string> = {
  health: "var(--emerald)",
  relationships: "var(--coral)",
  career: "var(--indigo)",
  money: "var(--amber)",
};

function normalizeTenScale(score?: number) {
  if (score === undefined) return undefined;
  return score > 10 ? Math.round(score / 10) : score;
}

interface LifePillarsCardProps {
  scores: HrcmScores;
  evolution: ProfileEvolutionEntry[];
  activePillar?: string | null;
}

export function LifePillarsCard({
  scores,
  evolution,
  activePillar,
}: LifePillarsCardProps) {
  // Build chronological points from saved profile_evolution entries + current scores
  const snapshots = [...evolution]
    .filter((e) => e.hrcm_scores && Object.keys(e.hrcm_scores).length > 0)
    .sort((a, b) => a.version - b.version)
    .map((e) => ({
      label: `v${e.version}`,
      scores: e.hrcm_scores,
    }));

  const hasChart = snapshots.length >= 2;

  return (
    <section className="bento-card space-y-4 p-5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-indigo">
            <Compass className="h-4 w-4" />
            <h2 className="text-sm font-semibold text-ink">
              <Define term="HRCM">4 Life Pillars</Define>
            </h2>
          </div>
          {activePillar && (
            <span className="rounded-full bg-emerald-soft px-2.5 py-0.5 text-[11px] font-semibold text-emerald">
              Focus: {activePillar}
            </span>
          )}
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
          Re-scored every Sunday in your Weekly Review; we focus on 1 pillar per
          30-day sprint.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {HRCM_PILLARS.map((pillar) => {
          const val = normalizeTenScale(scores[pillar.key]);
          const pct = val !== undefined ? Math.min(100, Math.max(0, val * 10)) : 0;
          return (
            <div
              key={pillar.key}
              className="rounded-2xl border border-border-subtle bg-canvas p-3.5"
            >
              <div className="flex items-baseline justify-between gap-1">
                <p className="text-xs font-semibold text-ink-secondary">
                  {pillar.label}
                </p>
                <p className="text-base font-bold tabular-nums text-ink">
                  {val !== undefined ? val : "—"}
                  {val !== undefined && (
                    <span className="ml-0.5 text-[11px] font-medium text-ink-muted">
                      /10
                    </span>
                  )}
                </p>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  className={`h-full rounded-full ${pillar.accentBg}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {hasChart ? (
        <div className="rounded-2xl bg-canvas p-3">
          <div className="mb-2 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-ink-muted">
            {HRCM_PILLARS.map((p) => (
              <span key={p.key} className="inline-flex items-center gap-1">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: PILLAR_COLORS[p.key] }}
                />
                {p.label}
              </span>
            ))}
          </div>
          <svg
            viewBox="0 0 320 96"
            className="w-full"
            role="img"
            aria-label="Life Pillars progress over time"
          >
            {HRCM_PILLARS.map((p) => {
              const pts = snapshots.map((s, idx) => {
                const raw = normalizeTenScale(s.scores[p.key]) ?? 0;
                const x = 14 + (idx / (snapshots.length - 1)) * 292;
                const y = 10 + (1 - raw / 10) * 68;
                return `${x},${y}`;
              });
              return (
                <polyline
                  key={p.key}
                  fill="none"
                  stroke={PILLAR_COLORS[p.key]}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={pts.join(" ")}
                />
              );
            })}
            <text x="14" y="92" fontSize="9" fill="var(--ink-muted)">
              {snapshots[0].label}
            </text>
            <text x="306" y="92" fontSize="9" textAnchor="end" fill="var(--ink-muted)">
              {snapshots[snapshots.length - 1].label}
            </text>
          </svg>
        </div>
      ) : (
        <p className="text-xs text-ink-muted">
          Progress over time appears after 2 Sunday pillar check-ins.
        </p>
      )}
    </section>
  );
}
