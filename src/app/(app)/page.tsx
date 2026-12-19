import {
  Activity,
  CheckCircle2,
  Clock,
  Sparkles,
  Sun,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { getDashboardSnapshot } from "@/lib/data/queries";

export const dynamic = "force-dynamic";

function formatShortTime(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export default async function TodayPage() {
  const { mode, pulses, latestCheckin } = await getDashboardSnapshot();
  const positiveCount = pulses.filter((p) => p.valence === "positive").length;
  const negativeCount = pulses.filter((p) => p.valence === "negative").length;
  const todayLabel = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(new Date());

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={todayLabel}
        title="Today"
        mode={mode}
        trailing={
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-border-subtle bg-surface text-amber">
            <Sun className="h-5 w-5" />
          </div>
        }
      />

      {/* Anchor Card */}
      <section className="bento-card p-5">
        <div className="flex items-center gap-2 text-indigo">
          <Sparkles className="h-4 w-4" />
          <span className="text-xs font-semibold uppercase tracking-[0.12em]">
            Daily Anchor
          </span>
        </div>
        <p className="mt-2.5 text-lg font-semibold leading-snug tracking-tight text-ink">
          {latestCheckin?.tomorrow_anchor ??
            "Set tonight's anchor during your evening check-in."}
        </p>
        <p className="mt-1.5 text-sm text-ink-secondary">
          Tap the <span className="font-semibold text-ink">+</span> button
          below anytime to log a 2S2C pulse or run an SOS reset.
        </p>
      </section>

      {/* Pulse Count Grid */}
      <section className="grid grid-cols-2 gap-3">
        <div className="bento-card p-5">
          <span className="inline-flex rounded-full bg-emerald-soft px-2.5 py-1 text-[11px] font-semibold text-emerald">
            Positive
          </span>
          <p className="mt-3 text-3xl font-bold tracking-tight text-ink">
            {positiveCount}
          </p>
          <p className="mt-0.5 text-xs text-ink-muted">Recent pulses</p>
        </div>

        <div className="bento-card p-5">
          <span className="inline-flex rounded-full bg-coral-soft px-2.5 py-1 text-[11px] font-semibold text-coral">
            Triggers
          </span>
          <p className="mt-3 text-3xl font-bold tracking-tight text-ink">
            {negativeCount}
          </p>
          <p className="mt-0.5 text-xs text-ink-muted">Recent pulses</p>
        </div>
      </section>

      {/* Daily Check-in Placeholder */}
      <section className="bento-card p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald" />
            <h2 className="text-sm font-semibold text-ink">Evening Check-in</h2>
          </div>
          <span className="rounded-full bg-surface-muted px-2.5 py-1 text-[11px] font-semibold text-ink-secondary">
            Day {latestCheckin?.day_number ?? 1}
          </span>
        </div>

        {latestCheckin ? (
          <div className="mt-3 space-y-3">
            <p className="text-sm leading-relaxed text-ink-secondary">
              {latestCheckin.raw_input}
            </p>
            {latestCheckin.evidence_win && (
              <div className="rounded-2xl bg-emerald-soft px-3.5 py-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald">
                  Evidence Win
                </p>
                <p className="mt-0.5 text-sm font-medium text-ink">
                  {latestCheckin.evidence_win}
                </p>
              </div>
            )}
          </div>
        ) : (
          <p className="mt-3 text-sm text-ink-muted">
            No check-in logged yet. Your fact vs. story reflection, conduct
            audit, and Ho&apos;oponopono script will live here.
          </p>
        )}
      </section>

      {/* Recent Pulse Feed */}
      <section className="bento-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-ink-secondary" />
            <h2 className="text-sm font-semibold text-ink">Recent Pulses</h2>
          </div>
          <span className="text-xs font-medium text-ink-muted">
            {pulses.length} logged
          </span>
        </div>

        {pulses.length === 0 ? (
          <p className="rounded-2xl bg-canvas px-4 py-5 text-center text-sm text-ink-muted">
            Your 2S2C pulse stream will appear here.
          </p>
        ) : (
          <ul className="divide-y divide-border-subtle">
            {pulses.slice(0, 5).map((pulse) => {
              const isPositive = pulse.valence === "positive";
              return (
                <li
                  key={pulse.id}
                  className="flex min-h-[52px] items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                        isPositive ? "bg-emerald" : "bg-coral"
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {pulse.emotion}
                      </p>
                      <p className="truncate text-xs text-ink-muted">
                        {pulse.trigger_tag ?? pulse.note ?? "Quick pulse"}
                      </p>
                    </div>
                  </div>
                  <span className="flex shrink-0 items-center gap-1 text-xs text-ink-muted">
                    <Clock className="h-3 w-3" />
                    {formatShortTime(pulse.created_at)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
