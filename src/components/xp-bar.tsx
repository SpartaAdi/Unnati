"use client";

import { motion } from "framer-motion";
import { Flame } from "lucide-react";
import { getLevelInfo } from "@/lib/gamification";

interface XpBarProps {
  xp: number;
  streakDays?: number;
}

export function XpBar({ xp, streakDays = 0 }: XpBarProps) {
  const info = getLevelInfo(xp);

  return (
    <section className="bento-card p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Level {info.level} · {info.name}
          </p>
          <p className="mt-0.5 text-lg font-bold tabular-nums text-ink">
            {xp.toLocaleString()}{" "}
            <span className="text-xs font-medium text-ink-muted">
              {info.nextXp ? `/ ${info.nextXp.toLocaleString()} XP` : "XP · Max"}
            </span>
          </p>
        </div>

        {streakDays > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-soft px-3 py-1 text-xs font-semibold text-amber">
            <Flame className="h-3.5 w-3.5" />
            {streakDays}d streak
          </span>
        )}
      </div>

      <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${info.progressPct}%` }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="h-full rounded-full bg-gradient-to-r from-emerald to-indigo"
        />
      </div>
    </section>
  );
}
