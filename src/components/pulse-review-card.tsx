"use client";

import { CloudOff, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { cleanText } from "@/lib/clean-text";
import type { PulseAiReview } from "@/types/database";

interface PulseReviewCardProps {
  review: PulseAiReview | null;
  loading?: boolean;
  offline?: boolean;
  error?: string | null;
  onRetry?: () => void;
  compact?: boolean;
}

export function PulseReviewCard({
  review,
  loading = false,
  offline = false,
  error = null,
  onRetry,
  compact = false,
}: PulseReviewCardProps) {
  if (offline) {
    return (
      <div className="rounded-3xl border border-amber/25 bg-amber-soft p-4">
        <div className="flex items-center gap-2 text-amber">
          <CloudOff className="h-4 w-4 shrink-0" />
          <p className="text-xs font-semibold">
            Saved offline · AI review unavailable offline
          </p>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
          Your reflection is safely queued and will sync when you&apos;re back
          online.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="rounded-3xl border border-indigo/20 bg-indigo-soft p-4">
        <div className="flex items-center gap-2 text-indigo">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span className="text-xs font-semibold uppercase tracking-[0.12em]">
            Unnati Review
          </span>
        </div>
        <p className="mt-2 text-sm text-ink-secondary">
          Reading your 3-hour reflection...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-3xl border border-border-subtle bg-surface p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-ink-muted">
            <Sparkles className="h-3.5 w-3.5" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em]">
              Unnati Review
            </span>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-border-subtle bg-canvas px-3 text-xs font-semibold text-ink transition active:scale-95"
            >
              <RefreshCw className="h-3 w-3" />
              Retry
            </button>
          )}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
          Mood saved safely. {cleanText(error)}
        </p>
      </div>
    );
  }

  if (!review) return null;

  return (
    <div
      className={`rounded-3xl border border-indigo/20 bg-indigo-soft text-left ${
        compact ? "space-y-2.5 p-3.5" : "space-y-3 p-4"
      }`}
    >
      <div className="flex items-center gap-1.5 text-indigo">
        <Sparkles className="h-4 w-4 shrink-0" />
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em]">
          Unnati Review
        </span>
      </div>

      <div className="privacy-blur space-y-2.5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Pattern / Win
          </p>
          <p className="mt-0.5 text-sm font-medium leading-snug text-ink">
            {cleanText(review.pattern_or_win)}
          </p>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            How you handled it
          </p>
          <p className="mt-0.5 text-sm leading-snug text-ink-secondary">
            {cleanText(review.management_audit)}
          </p>
        </div>

        <div className="rounded-2xl bg-surface/85 px-3 py-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald">
            Next 3 hours
          </p>
          <p className="mt-0.5 text-sm font-semibold leading-snug text-ink">
            {cleanText(review.next_3h_nudge)}
          </p>
        </div>
      </div>
    </div>
  );
}
