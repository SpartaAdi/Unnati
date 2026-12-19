"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Activity, ArrowLeft, ShieldAlert, Wind, X } from "lucide-react";
import { PulseCheckFlow } from "@/components/pulse-check-flow";

type SheetView = "menu" | "pulse" | "reset";

interface QuickActionSheetProps {
  onClose: () => void;
}

const RESET_STEPS = [
  { label: "Exhale slowly", detail: "In 4 seconds, out 6 seconds — twice." },
  { label: "Soften tension", detail: "Drop shoulders, unclench jaw, relax hands." },
  { label: "Drop the blame", detail: "Own your part, release what isn't yours." },
  { label: "Start fresh", detail: "Pick one tiny calm next move." },
];

export function QuickActionSheet({ onClose }: QuickActionSheetProps) {
  const [view, setView] = useState<SheetView>("menu");

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Quick actions"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 64, opacity: 0.85 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 64, opacity: 0 }}
        transition={{ type: "spring", stiffness: 420, damping: 34 }}
        className="w-full max-w-[440px] rounded-t-[2rem] border border-border-subtle bg-surface px-5 pt-3 pb-7 shadow-[0_-12px_40px_rgba(0,0,0,0.16)] safe-pb"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1.5 w-11 rounded-full bg-border-strong" />

        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {view !== "menu" && (
              <button
                type="button"
                onClick={() => setView("menu")}
                aria-label="Back to quick actions"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-border-subtle bg-canvas text-ink transition active:scale-95"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            <h2 className="text-lg font-semibold tracking-tight text-ink">
              {view === "menu" && "Quick Capture"}
              {view === "pulse" && "2-Hour Mood Check"}
              {view === "reset" && "60-Sec Reset"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sheet"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-ink-secondary transition active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <AnimatePresence mode="wait">
          {view === "menu" && (
            <motion.div
              key="menu"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.14 }}
              className="grid gap-3"
            >
              <button
                type="button"
                onClick={() => setView("pulse")}
                className="flex min-h-[76px] w-full items-center gap-4 rounded-3xl border border-emerald/25 bg-emerald-soft p-4 text-left transition active:scale-[0.99]"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald text-white shadow-xs">
                  <Activity className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-base font-semibold text-ink">
                    2-Hour Mood Check
                  </p>
                  <p className="text-sm text-ink-secondary">
                    2-tap check-in with instant body shift if tense.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setView("reset")}
                className="flex min-h-[76px] w-full items-center gap-4 rounded-3xl border border-coral/25 bg-coral-soft p-4 text-left transition active:scale-[0.99]"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-coral text-white shadow-xs">
                  <ShieldAlert className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-base font-semibold text-ink">
                    60-Sec Reset
                  </p>
                  <p className="text-sm text-ink-secondary">
                    Calm body &amp; mind reset when a trigger spikes.
                  </p>
                </div>
              </button>

              <Link
                href="/pulse"
                onClick={onClose}
                className="pt-1 text-center text-xs font-medium text-ink-muted hover:text-ink"
              >
                Open full-screen mood check →
              </Link>
            </motion.div>
          )}

          {view === "pulse" && (
            <motion.div
              key="pulse"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
            >
              <PulseCheckFlow embedded onComplete={onClose} />
            </motion.div>
          )}

          {view === "reset" && (
            <motion.div
              key="reset"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="space-y-3"
            >
              <div className="flex items-center gap-3 rounded-2xl bg-coral-soft p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-coral text-white">
                  <Wind className="h-5 w-5" />
                </div>
                <p className="text-sm font-medium leading-snug text-ink">
                  No big decision needed for the next 60 seconds. Reset first.
                </p>
              </div>

              <ol className="space-y-2">
                {RESET_STEPS.map((step, index) => (
                  <li
                    key={step.label}
                    className="flex items-start gap-3 rounded-2xl border border-border-subtle bg-canvas px-4 py-3"
                  >
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-canvas">
                      {index + 1}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-ink">
                        {step.label}
                      </p>
                      <p className="text-xs text-ink-secondary">{step.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>

              <button
                type="button"
                onClick={() => setView("pulse")}
                className="min-h-[48px] w-full rounded-2xl bg-ink px-4 text-sm font-semibold text-canvas transition active:scale-[0.99]"
              >
                Steadier now — log mood check
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}
