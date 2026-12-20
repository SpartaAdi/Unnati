"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { ShieldCheck, Wind, X } from "lucide-react";
import { cleanText } from "@/lib/clean-text";

const emptySubscribe = () => () => {};

interface ToughMomentPrimeProps {
  dailyRule: string | null;
  groundingBelief: string | null;
}

const TOTAL_SECONDS = 30;

export function ToughMomentPrime({
  dailyRule,
  groundingBelief,
}: ToughMomentPrimeProps) {
  const [open, setOpen] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(TOTAL_SECONDS);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open || secondsLeft <= 0) return;
    const timer = window.setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [open, secondsLeft]);

  const handleOpen = () => {
    setSecondsLeft(TOTAL_SECONDS);
    setOpen(true);
  };

  const breathNumber = Math.min(3, Math.floor((TOTAL_SECONDS - secondsLeft) / 10) + 1);
  const phaseInCycle = (TOTAL_SECONDS - secondsLeft) % 10;
  const phaseLabel =
    secondsLeft === 0
      ? "You're steady."
      : phaseInCycle < 4
        ? "Inhale slowly..."
        : "Exhale long...";

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-indigo/25 bg-indigo-soft px-4 text-xs font-semibold text-indigo transition active:scale-95"
      >
        <Wind className="h-3.5 w-3.5" />
        Tough Moment Prime · 30s
      </button>

      {mounted &&
        open &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="30-Second Tough Moment Prime"
            style={{ backgroundColor: "var(--canvas)" }}
            className="fixed inset-0 z-[9999] flex flex-col items-center justify-between px-6 py-10 safe-pt safe-pb"
          >
            <div className="flex w-full max-w-[400px] items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
                Tough Moment Prime
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close prime"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-border-subtle bg-surface text-ink-secondary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-col items-center text-center">
              {/* 3 slow Headspace breathing circles */}
              <div className="relative flex h-60 w-60 items-center justify-center">
                {[0, 1, 2].map((ring) => (
                  <motion.div
                    key={ring}
                    animate={
                      secondsLeft > 0
                        ? {
                            scale: [0.88 + ring * 0.08, 1.15 + ring * 0.08, 0.88 + ring * 0.08],
                            opacity: [0.18 + ring * 0.05, 0.36, 0.18 + ring * 0.05],
                          }
                        : { scale: 1, opacity: 0.25 }
                    }
                    transition={{
                      duration: 10,
                      repeat: secondsLeft > 0 ? Infinity : 0,
                      ease: "easeInOut",
                      delay: ring * 0.35,
                    }}
                    className="absolute inset-4 rounded-full bg-indigo"
                  />
                ))}

                <div className="relative flex h-36 w-36 flex-col items-center justify-center rounded-full border border-border-subtle bg-surface shadow-lg">
                  {secondsLeft === 0 ? (
                    <ShieldCheck className="h-10 w-10 text-emerald" />
                  ) : (
                    <>
                      <p className="text-3xl font-bold tabular-nums text-ink">
                        {secondsLeft}s
                      </p>
                      <p className="mt-1 text-[11px] font-medium text-ink-muted">
                        Breath {breathNumber} of 3
                      </p>
                    </>
                  )}
                </div>
              </div>

              <p className="mt-4 text-lg font-bold text-ink">{phaseLabel}</p>

              {/* Active Focus */}
              {dailyRule && (
                <div className="bento-card mt-6 w-full max-w-[360px] p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo">
                    Today&apos;s 1 Focus
                  </p>
                  <p className="privacy-blur mt-1 text-sm font-semibold text-ink">
                    {cleanText(dailyRule)}
                  </p>
                </div>
              )}

              {/* Grounding Belief Flash */}
              {groundingBelief && (
                <p className="privacy-blur mt-4 max-w-[320px] text-sm font-medium italic leading-relaxed text-emerald">
                  “{cleanText(groundingBelief)}”
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-[52px] w-full max-w-[360px] rounded-2xl bg-ink text-sm font-semibold text-canvas"
            >
              {secondsLeft === 0 ? "I'm ready" : "Done early"}
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}
