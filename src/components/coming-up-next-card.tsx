"use client";

import Link from "next/link";
import { Lock, Sparkles } from "lucide-react";
import type { NextUnlockInfo } from "@/lib/unlocks";

interface ComingUpNextCardProps {
  info: NextUnlockInfo;
}

export function ComingUpNextCard({ info }: ComingUpNextCardProps) {
  return (
    <section className="bento-card p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-indigo">
          <Lock className="h-4 w-4" />
          <p className="text-xs font-semibold uppercase tracking-[0.12em]">
            Coming Up Next · Level {info.nextLevel}
          </p>
        </div>
        <span className="rounded-full bg-indigo-soft px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-indigo">
          {info.activeDays}/{info.requiredDays} days
        </span>
      </div>

      <p className="mt-2.5 text-sm font-semibold text-ink">{info.headline}</p>

      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
        <div
          className="h-full rounded-full bg-indigo transition-all duration-300"
          style={{ width: `${info.progressPct}%` }}
        />
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {info.tools.map((tool) => (
          <span
            key={tool.id}
            className="rounded-full border border-border-subtle bg-canvas px-2.5 py-1 text-[11px] font-medium text-ink-secondary"
          >
            {tool.name}
          </span>
        ))}
      </div>

      <Link
        href="/me#settings"
        className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo hover:underline"
      >
        <Sparkles className="h-3.5 w-3.5" />
        Want them now? Unlock All in Me → Settings
      </Link>
    </section>
  );
}
