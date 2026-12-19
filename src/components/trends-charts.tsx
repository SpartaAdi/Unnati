"use client";

import { motion } from "framer-motion";
import type { DailyRatioPoint } from "@/lib/gamification";
import type { EqSnapshot } from "@/types/database";

function buildSmoothPath(coords: { x: number; y: number }[]) {
  if (coords.length === 0) return "";
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
  let d = `M ${coords[0].x} ${coords[0].y}`;
  for (let i = 0; i < coords.length - 1; i += 1) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

export function MoodRatioChart({ points }: { points: DailyRatioPoint[] }) {
  if (points.length === 0) {
    return (
      <div className="flex h-36 items-center justify-center rounded-2xl bg-canvas px-4 text-center text-xs text-ink-muted">
        Log a few Mood Checks to plot your 30-day curve toward the 80% goal.
      </div>
    );
  }

  const width = 340;
  const height = 140;
  const padX = 16;
  const padTop = 18;
  const padBottom = 26;
  const innerW = width - padX * 2;
  const innerH = height - padTop - padBottom;

  const yForPct = (pct: number) => padTop + (1 - pct / 100) * innerH;
  const coords = points.map((p, i) => ({
    x:
      points.length === 1
        ? padX + innerW / 2
        : padX + (i / (points.length - 1)) * innerW,
    y: yForPct(p.ratio),
    point: p,
  }));

  const linePath = buildSmoothPath(coords);
  const goalY = yForPct(80);
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x} ${padTop + innerH} L ${coords[0].x} ${padTop + innerH} Z`
      : "";

  return (
    <div className="rounded-2xl bg-canvas p-3">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible"
        role="img"
        aria-label="30-day positive mood ratio chart with 80% goal line"
      >
        <defs>
          <linearGradient id="moodAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--emerald)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--emerald)" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Dashed 80% Goal Line */}
        <line
          x1={padX}
          y1={goalY}
          x2={width - padX}
          y2={goalY}
          stroke="var(--amber)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />
        <text
          x={width - padX}
          y={goalY - 5}
          textAnchor="end"
          fontSize="9"
          fontWeight="600"
          fill="var(--amber)"
        >
          80% Goal
        </text>

        {/* Area fill */}
        {areaPath && <path d={areaPath} fill="url(#moodAreaGrad)" />}

        {/* Smooth line */}
        <motion.path
          d={linePath}
          fill="none"
          stroke="var(--emerald)"
          strokeWidth="3"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        />

        {/* Points */}
        {coords.map(({ x, y, point }) => (
          <circle
            key={point.dateKey}
            cx={x}
            cy={y}
            r="3.5"
            fill="var(--surface)"
            stroke="var(--emerald)"
            strokeWidth="2"
          />
        ))}

        {/* Edge labels */}
        <text
          x={padX}
          y={height - 6}
          fontSize="9"
          fill="var(--ink-muted)"
        >
          {points[0].label}
        </text>
        {points.length > 1 && (
          <text
            x={width - padX}
            y={height - 6}
            textAnchor="end"
            fontSize="9"
            fill="var(--ink-muted)"
          >
            {points[points.length - 1].label}
          </text>
        )}
      </svg>
    </div>
  );
}

export function EqTrendChart({ snapshots }: { snapshots: EqSnapshot[] }) {
  if (snapshots.length < 2) {
    return (
      <div className="flex h-20 items-center justify-center rounded-2xl bg-canvas px-4 text-center text-xs text-ink-muted">
        EQ trend appears after 2 days of snapshots.
      </div>
    );
  }

  const ordered = [...snapshots].sort((a, b) =>
    a.snapshot_date.localeCompare(b.snapshot_date),
  );
  const width = 340;
  const height = 76;
  const padX = 12;
  const padY = 12;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const coords = ordered.map((snap, i) => ({
    x: padX + (i / (ordered.length - 1)) * innerW,
    y: padY + (1 - snap.score / 100) * innerH,
    snap,
  }));

  const path = buildSmoothPath(coords);

  return (
    <div className="rounded-2xl bg-canvas px-3 py-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        role="img"
        aria-label="EQ score trend mini-chart"
      >
        <motion.path
          d={path}
          fill="none"
          stroke="var(--indigo)"
          strokeWidth="2.5"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        />
        {coords.map(({ x, y, snap }) => (
          <circle
            key={snap.id}
            cx={x}
            cy={y}
            r="3"
            fill="var(--surface)"
            stroke="var(--indigo)"
            strokeWidth="2"
          />
        ))}
      </svg>
    </div>
  );
}
