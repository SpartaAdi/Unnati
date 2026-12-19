import { Grid } from "lucide-react";
import type { HeatmapRow, HeatmapTone } from "@/lib/gamification";

const TONE_CLASS: Record<HeatmapTone, string> = {
  emerald: "bg-emerald",
  amber: "bg-amber",
  coral: "bg-coral",
  empty: "bg-surface-muted",
};

interface TimeHeatmapProps {
  dayLabels: string[];
  rows: HeatmapRow[];
  insight: string;
}

export function TimeHeatmap({ dayLabels, rows, insight }: TimeHeatmapProps) {
  return (
    <section className="bento-card space-y-3 p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-indigo">
          <Grid className="h-4 w-4" />
          <h2 className="text-sm font-semibold text-ink">
            Time-of-Day Pattern Heatmap
          </h2>
        </div>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
          7 days
        </span>
      </div>

      {/* Column day labels */}
      <div className="space-y-1.5">
        <div className="grid grid-cols-[54px_repeat(7,1fr)] items-center gap-1.5">
          <span />
          {dayLabels.map((label, idx) => (
            <span
              key={idx}
              className="text-center text-[10px] font-semibold text-ink-muted"
            >
              {label}
            </span>
          ))}
        </div>

        {rows.map((row) => (
          <div
            key={row.slot}
            className="grid grid-cols-[54px_repeat(7,1fr)] items-center gap-1.5"
          >
            <span className="text-[10px] font-medium tabular-nums text-ink-muted">
              {row.label}
            </span>
            {row.cells.map((cell) => (
              <span
                key={cell.dateKey}
                title={`${row.label} · ${cell.dateKey} (${cell.count} checks)`}
                className={`h-6 w-full rounded-lg transition ${TONE_CLASS[cell.tone]}`}
              />
            ))}
          </div>
        ))}
      </div>

      <p className="privacy-blur rounded-2xl bg-canvas px-3.5 py-2.5 text-xs font-medium text-ink-secondary">
        {insight}
      </p>
    </section>
  );
}
