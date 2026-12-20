"use client";

import { CheckCircle2, Lock, Sparkles } from "lucide-react";
import { XpBar } from "@/components/xp-bar";
import {
  getEffectiveLevel,
  LEVEL_THRESHOLDS,
  LEVEL_TOOLS,
  type UnlockLevel,
} from "@/lib/unlocks";
import type { UserProfile } from "@/types/database";

const ROADMAP_LEVELS: { level: UnlockLevel; title: string; subtitle: string }[] = [
  {
    level: 1,
    title: "Level 1 · Foundation",
    subtitle: "Active from Day 1",
  },
  {
    level: 2,
    title: "Level 2 · Calm Recovery",
    subtitle: `Unlocks at ${LEVEL_THRESHOLDS[2]} active days`,
  },
  {
    level: 3,
    title: "Level 3 · Deep Mastery",
    subtitle: `Unlocks at ${LEVEL_THRESHOLDS[3]} active days`,
  },
];

interface GrowthCenterCardProps {
  profile: UserProfile | null;
  xp: number;
  streakDays: number;
}

export function GrowthCenterCard({
  profile,
  xp,
  streakDays,
}: GrowthCenterCardProps) {
  const effectiveLevel = getEffectiveLevel(profile);
  const activeDays = Math.max(0, profile?.active_days ?? 0);

  return (
    <section id="growth-center" className="space-y-3 scroll-mt-6">
      <XpBar xp={xp} streakDays={streakDays} />

      <div className="bento-card space-y-4 p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-indigo">
            <Sparkles className="h-4 w-4" />
            <h2 className="text-sm font-semibold text-ink">
              XP &amp; Growth Center
            </h2>
          </div>
          <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-ink-secondary">
            {activeDays} active day{activeDays === 1 ? "" : "s"}
          </span>
        </div>

        <p className="text-xs leading-relaxed text-ink-secondary">
          We keep Today quiet by starting with 3 simple habits and unlocking
          deeper tools gradually as your consistency builds.
        </p>

        <div className="space-y-3">
          {ROADMAP_LEVELS.map(({ level, title, subtitle }) => {
            const unlocked = effectiveLevel >= level;
            const threshold = LEVEL_THRESHOLDS[level];
            const pct =
              threshold === 0
                ? 100
                : Math.min(100, Math.round((activeDays / threshold) * 100));
            const tools = LEVEL_TOOLS.filter((t) => t.level === level);

            return (
              <div
                key={level}
                className={`rounded-2xl border p-4 ${
                  unlocked
                    ? "border-emerald/25 bg-emerald-soft"
                    : "border-border-subtle bg-canvas"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {unlocked ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                    )}
                    <p className="text-xs font-bold uppercase tracking-wider text-ink">
                      {title}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      unlocked
                        ? "bg-surface text-emerald"
                        : "bg-surface-muted text-ink-muted"
                    }`}
                  >
                    {unlocked ? "Unlocked" : `${activeDays}/${threshold}d`}
                  </span>
                </div>

                <p className="mt-1 text-[11px] text-ink-secondary">{subtitle}</p>

                {!unlocked && (
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full bg-indigo transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                )}

                <ul className="mt-3 space-y-1.5">
                  {tools.map((tool) => (
                    <li
                      key={tool.id}
                      className="flex flex-col text-xs leading-snug"
                    >
                      <span className="font-semibold text-ink">{tool.name}</span>
                      <span className="text-[11px] text-ink-secondary">
                        {tool.summary}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
