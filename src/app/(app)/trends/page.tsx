import { Flame, Sparkles, TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { getDashboardSnapshot } from "@/lib/data/queries";

export const dynamic = "force-dynamic";

export default async function TrendsPage() {
  const { mode, latestReview } = await getDashboardSnapshot();
  const ratioPct = Math.round((latestReview?.positive_ratio ?? 0) * 100);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={`Week ${latestReview?.week_number ?? 1}`}
        title="Trends"
        mode={mode}
        trailing={
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-border-subtle bg-surface text-emerald">
            <TrendingUp className="h-5 w-5" />
          </div>
        }
      />

      {/* Positive Ratio Card */}
      <section className="bento-card p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Positive Ratio
            </p>
            <p className="mt-2 text-4xl font-bold tracking-tight text-ink">
              {latestReview ? `${ratioPct}%` : "—"}
            </p>
            <p className="mt-1 text-sm text-ink-secondary">
              Share of regulated, constructive pulses this week.
            </p>
          </div>
          <span className="rounded-full bg-emerald-soft px-3 py-1 text-xs font-semibold text-emerald">
            Balanced
          </span>
        </div>

        <div className="mt-5 h-3 w-full overflow-hidden rounded-full bg-surface-muted">
          <div
            className="h-full rounded-full bg-emerald transition-all"
            style={{ width: `${Math.min(100, Math.max(0, ratioPct))}%` }}
          />
        </div>
      </section>

      {/* AI Insights */}
      <section className="bento-card p-5">
        <div className="flex items-center gap-2 text-indigo">
          <Sparkles className="h-4 w-4" />
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em]">
            Weekly Synthesis
          </h2>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-ink">
          {latestReview?.insights ??
            "Once your first weekly review runs, AI insights connecting pulses, check-ins, and trigger windows will appear here."}
        </p>
      </section>

      {/* Top Triggers */}
      <section className="bento-card p-5">
        <div className="mb-3 flex items-center gap-2 text-coral">
          <Flame className="h-4 w-4" />
          <h2 className="text-sm font-semibold text-ink">Top Triggers</h2>
        </div>

        {latestReview?.top_triggers?.length ? (
          <div className="flex flex-wrap gap-2">
            {latestReview.top_triggers.map((trigger) => (
              <span
                key={trigger}
                className="rounded-full bg-coral-soft px-3.5 py-2 text-xs font-semibold text-coral"
              >
                {trigger}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-sm text-ink-muted">
            Recurring triggers will surface automatically from your 2S2C pulse
            logs.
          </p>
        )}
      </section>

      {/* Placeholder Trend Canvas */}
      <section className="bento-card p-5">
        <h2 className="text-sm font-semibold text-ink">30-Day Pulse Rhythm</h2>
        <p className="mt-1 text-xs text-ink-muted">
          Chart slot ready for longitudinal check-in &amp; valence data.
        </p>
        <div className="mt-4 flex h-28 items-end justify-between gap-2 rounded-2xl bg-canvas p-4">
          {[40, 58, 46, 72, 64, 80, 68].map((height, idx) => (
            <div
              key={idx}
              className="flex flex-1 flex-col items-center gap-2"
            >
              <div
                className={`w-full rounded-full ${
                  height >= 60 ? "bg-emerald/75" : "bg-amber/65"
                }`}
                style={{ height: `${height}%` }}
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
