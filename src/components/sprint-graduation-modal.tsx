"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Award, Check, Loader2, Sparkles, X } from "lucide-react";
import { useOptionalAppData } from "@/components/app-data-provider";
import { cleanText } from "@/lib/clean-text";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";
import type { HrcmScores, SprintSnapshot } from "@/types/database";

const PILLARS = ["Health", "Relationships", "Career", "Money"] as const;
const emptySubscribe = () => () => {};

interface SprintGraduationModalProps {
  mode: "live" | "preview";
  sprintNumber: number;
  currentPillar: string;
  day1: SprintSnapshot;
  currentScores: HrcmScores;
  currentEq: number;
  autoOpen?: boolean;
  triggerLabel?: string;
}

export function SprintGraduationModal({
  mode,
  sprintNumber,
  currentPillar,
  day1,
  currentScores,
  currentEq,
  autoOpen = false,
  triggerLabel,
}: SprintGraduationModalProps) {
  const router = useRouter();
  const appData = useOptionalAppData();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const [open, setOpen] = useState(autoOpen);
  const [loading, setLoading] = useState(false);
  const [starting, setStarting] = useState(false);
  const [reviewBullets, setReviewBullets] = useState<string[] | null>(null);
  const [nextPillar, setNextPillar] = useState<string>(
    PILLARS.find((p) => p !== currentPillar) ?? "Health",
  );
  const [error, setError] = useState<string | null>(null);
  const [graduated, setGraduated] = useState(false);
  const inFlightRef = useRef(false);

  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const generateReview = async () => {
    if (loading || inFlightRef.current) return;
    inFlightRef.current = true;
    setLoading(true);
    setError(null);
    try {
      if (mode !== "live") {
        setReviewBullets([
          "Showed up consistently across your 30-day sprint.",
          "Caught stress triggers earlier before reacting on autopilot.",
          "Built tangible proof in your Wins Vault.",
          "Carry your simplest daily habit forward into the next sprint.",
        ]);
        return;
      }

      const response = await fetch("/api/sprint/graduate", { method: "POST" });
      const data = (await response.json()) as {
        error?: string;
        review_bullets?: string[];
      };
      if (!response.ok) {
        setError(data.error ?? "Could not generate Sprint review.");
        return;
      }
      setReviewBullets((data.review_bullets ?? []).map(cleanText));
    } catch {
      setError("Network error generating Sprint review.");
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  };

  const handleStartNext = async () => {
    setStarting(true);
    setError(null);
    try {
      if (mode !== "live") {
        setGraduated(true);
        return;
      }
      const response = await fetch("/api/sprint/start-next", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nextPillar,
          reviewBullets: reviewBullets ?? [],
          day30Eq: currentEq,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not start next sprint.");
        return;
      }
      setGraduated(true);
      setOpen(false);
      if (appData) {
        void appData.refresh();
      } else {
        router.refresh();
      }
    } catch {
      setError("Network error starting next sprint.");
    } finally {
      setStarting(false);
    }
  };

  const day1Scores = day1.hrcm_scores ?? {};

  return (
    <>
      {triggerLabel && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-border-subtle bg-canvas px-4 text-sm font-semibold text-ink transition active:scale-[0.99]"
        >
          <Award className="h-4 w-4 text-amber" />
          {triggerLabel}
        </button>
      )}

      {mounted &&
        open &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Sprint ${sprintNumber} Graduation`}
            style={{ backgroundColor: "rgba(0, 0, 0, 0.55)" }}
            className="fixed inset-0 z-[9999] flex items-center justify-center px-4 py-6 backdrop-blur-[2px]"
            onClick={() => setOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ backgroundColor: "var(--surface)" }}
              className="max-h-[88dvh] w-full max-w-[400px] space-y-4 overflow-y-auto rounded-[2rem] border border-border-subtle p-6 shadow-2xl lg:max-w-xl"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber">
                    Day 30 Graduation
                  </p>
                  <h2 className="mt-1 text-2xl font-bold text-ink">
                    Sprint {sprintNumber} Complete
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close graduation modal"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-ink-secondary"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Side-by-Side Day 1 vs Day 30 */}
              <div className="rounded-2xl border border-border-subtle bg-canvas p-4">
                <div className="grid grid-cols-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  <span>Metric</span>
                  <span className="text-center">Day 1</span>
                  <span className="text-right text-emerald">Day 30</span>
                </div>
                <div className="mt-2.5 space-y-1.5 text-xs">
                  <div className="grid grid-cols-3 font-semibold">
                    <span className="text-ink">EQ Score</span>
                    <span className="text-center tabular-nums text-ink-muted">
                      {day1.eq_score ?? "—"}
                    </span>
                    <span className="text-right tabular-nums text-emerald">
                      {currentEq}
                    </span>
                  </div>
                  {(["health", "relationships", "career", "money"] as const).map(
                    (key) => (
                      <div key={key} className="grid grid-cols-3 capitalize">
                        <span className="text-ink-secondary">{key}</span>
                        <span className="text-center tabular-nums text-ink-muted">
                          {day1Scores[key] ?? "—"}/10
                        </span>
                        <span className="text-right font-semibold tabular-nums text-ink">
                          {currentScores[key] ?? "—"}/10
                        </span>
                      </div>
                    ),
                  )}
                </div>
              </div>

              {/* 4-Bullet Sprint Review */}
              {!reviewBullets ? (
                <button
                  type="button"
                  onClick={() => void generateReview()}
                  disabled={loading}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-indigo-soft text-xs font-semibold text-indigo"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Writing 4-bullet review...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Generate 4-Bullet Sprint Review
                    </>
                  )}
                </button>
              ) : (
                <ul className="space-y-2 rounded-2xl bg-indigo-soft p-4">
                  {reviewBullets.map((b, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 text-xs leading-relaxed text-ink"
                    >
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo" />
                      <span>{cleanText(b)}</span>
                    </li>
                  ))}
                </ul>
              )}

              {/* Pick Next Pillar for Sprint N+1 */}
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Choose Sprint {sprintNumber + 1} Focus Pillar
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {PILLARS.map((pillar) => (
                    <button
                      key={pillar}
                      type="button"
                      onClick={() => setNextPillar(pillar)}
                      className={`min-h-[44px] rounded-xl border text-xs font-semibold transition ${
                        nextPillar === pillar
                          ? "border-emerald bg-emerald text-white"
                          : "border-border-subtle bg-canvas text-ink-secondary"
                      }`}
                    >
                      {pillar}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <p className="rounded-2xl bg-coral-soft px-3 py-2 text-xs text-coral">
                  {error}
                </p>
              )}

              <button
                type="button"
                disabled={starting || graduated}
                onClick={() => void handleStartNext()}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-ink text-sm font-semibold text-canvas disabled:opacity-55"
              >
                {graduated ? (
                  <>
                    <Check className="h-4 w-4" />
                    Preview complete
                  </>
                ) : starting ? (
                  "Archiving & starting..."
                ) : (
                  `Archive & Start Sprint ${sprintNumber + 1}`
                )}
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
