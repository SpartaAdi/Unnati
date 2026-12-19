"use client";

import { motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { EqBreakdown } from "@/lib/gamification";

interface EqRingProps {
  eq: EqBreakdown;
  weeklyDelta: number;
}

const SIZE = 104;
const STROKE = 10;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function EqRing({ eq, weeklyDelta }: EqRingProps) {
  const dashOffset = CIRCUMFERENCE * (1 - Math.min(100, Math.max(0, eq.score)) / 100);

  const pillars = [
    { label: "Awareness", value: eq.awareness, color: "bg-indigo" },
    { label: "Stability", value: eq.stability, color: "bg-emerald" },
    { label: "Self-Control", value: eq.selfControl, color: "bg-amber" },
    { label: "Reframing", value: eq.reframing, color: "bg-coral" },
  ];

  return (
    <section className="bento-card p-5">
      <div className="flex items-center gap-4">
        <div className="relative h-[104px] w-[104px] shrink-0">
          <svg
            width={SIZE}
            height={SIZE}
            className="-rotate-90"
            aria-label={`EQ score ${eq.score} out of 100`}
          >
            <circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              stroke="var(--surface-muted)"
              strokeWidth={STROKE}
            />
            <motion.circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              stroke="var(--emerald)"
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              initial={{ strokeDashoffset: CIRCUMFERENCE }}
              animate={{ strokeDashoffset: dashOffset }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-bold tabular-nums leading-none text-ink">
              {eq.score}
            </span>
            <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              EQ
            </span>
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-bold text-ink">Live EQ Score</p>
            <span
              className={`inline-flex items-center gap-0.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                weeklyDelta > 0
                  ? "bg-emerald-soft text-emerald"
                  : weeklyDelta < 0
                    ? "bg-coral-soft text-coral"
                    : "bg-surface-muted text-ink-muted"
              }`}
            >
              {weeklyDelta > 0 ? (
                <ArrowUpRight className="h-3 w-3" />
              ) : weeklyDelta < 0 ? (
                <ArrowDownRight className="h-3 w-3" />
              ) : (
                <Minus className="h-3 w-3" />
              )}
              {weeklyDelta > 0 ? `+${weeklyDelta}` : weeklyDelta} this week
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2">
            {pillars.map((p) => (
              <div key={p.label}>
                <div className="flex items-center justify-between text-[10px] font-medium">
                  <span className="text-ink-muted">{p.label}</span>
                  <span className="tabular-nums text-ink">{p.value}/25</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className={`h-full rounded-full ${p.color}`}
                    style={{ width: `${(p.value / 25) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
