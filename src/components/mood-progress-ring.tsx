"use client";

interface MoodProgressRingProps {
  completed: number;
  goal: number;
  positiveCount: number;
  negativeCount: number;
}

export function MoodProgressRing({
  completed,
  goal,
  positiveCount,
  negativeCount,
}: MoodProgressRingProps) {
  const safeGoal = Math.max(1, goal);
  const progress = Math.min(1, completed / safeGoal);
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  return (
    <section className="bento-card flex items-center gap-4 p-5">
      <div className="relative h-20 w-20 shrink-0">
        <svg viewBox="0 0 80 80" className="h-20 w-20 -rotate-90">
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            strokeWidth="7"
            className="stroke-surface-muted"
          />
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="stroke-emerald transition-[stroke-dashoffset] duration-300"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-base font-bold tabular-nums leading-none text-ink">
            {completed}/{safeGoal}
          </span>
          <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
            Checks
          </span>
        </div>
      </div>

      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="text-sm font-semibold text-ink">Mood Check Progress</p>
        <p className="text-xs text-ink-secondary">
          {completed >= safeGoal
            ? "Daily rhythm complete."
            : `${safeGoal - completed} more check${safeGoal - completed === 1 ? "" : "s"} left today.`}
        </p>
        <div className="flex flex-wrap gap-2 pt-0.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-soft px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-emerald">
            {positiveCount} positive
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-coral-soft px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-coral">
            {negativeCount} tense
          </span>
        </div>
      </div>
    </section>
  );
}
