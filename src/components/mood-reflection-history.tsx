"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Sparkles } from "lucide-react";
import { PulseReviewCard } from "@/components/pulse-review-card";
import { cleanText } from "@/lib/clean-text";
import type { PulseLog } from "@/types/database";

interface MoodReflectionHistoryProps {
  pulses: PulseLog[];
}

function formatShortTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function MoodReflectionHistory({ pulses }: MoodReflectionHistoryProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (pulses.length === 0) return null;

  return (
    <section className="space-y-2.5 pt-2">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-muted">
          Today&apos;s Mood Reflections
        </h2>
        <span className="text-[11px] font-medium tabular-nums text-ink-muted">
          {pulses.length} logged
        </span>
      </div>

      <div className="space-y-2">
        {pulses.map((pulse) => {
          const isOpen = expandedId === pulse.id;
          const isPositive = pulse.valence === "positive";
          const noteText = pulse.note ? cleanText(pulse.note) : null;
          const hasDetails = Boolean(noteText || pulse.ai_review);

          return (
            <div
              key={pulse.id}
              className="bento-card overflow-hidden transition"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() =>
                  setExpandedId((prev) => (prev === pulse.id ? null : pulse.id))
                }
                className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition active:scale-[0.99]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                      isPositive ? "bg-emerald" : "bg-coral"
                    }`}
                  />
                  <span className="truncate text-sm font-semibold text-ink">
                    {cleanText(pulse.emotion)}
                  </span>
                  {pulse.trigger_tag && (
                    <span className="hidden shrink-0 rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-ink-secondary sm:inline-flex">
                      {cleanText(pulse.trigger_tag)}
                    </span>
                  )}
                  {pulse.ai_review && (
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-indigo-soft px-2 py-0.5 text-[11px] font-semibold text-indigo">
                      <Sparkles className="h-3 w-3" />
                      AI
                    </span>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-xs tabular-nums text-ink-muted">
                    {formatShortTime(pulse.created_at)}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-ink-muted transition-transform ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </div>
              </button>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    className="overflow-hidden border-t border-border-subtle"
                  >
                    <div className="space-y-3 px-4 py-3.5">
                      {pulse.trigger_tag && (
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                          Trigger:{" "}
                          <span className="text-ink-secondary">
                            {cleanText(pulse.trigger_tag)}
                          </span>
                        </p>
                      )}

                      {noteText ? (
                        <div className="rounded-2xl bg-canvas px-3.5 py-2.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                            3-Hour Reflection
                          </p>
                          <p className="privacy-blur mt-1 whitespace-pre-wrap text-sm leading-relaxed text-ink">
                            {noteText}
                          </p>
                        </div>
                      ) : !hasDetails ? (
                        <p className="text-xs text-ink-muted">
                          No reflection note saved for this check-in.
                        </p>
                      ) : null}

                      {pulse.ai_review && (
                        <PulseReviewCard review={pulse.ai_review} compact />
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </section>
  );
}
