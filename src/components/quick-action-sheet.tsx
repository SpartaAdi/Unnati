"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Activity, ArrowLeft, Lock, ShieldAlert, X } from "lucide-react";
import { PulseCheckFlow } from "@/components/pulse-check-flow";
import { SosResetFlow } from "@/components/sos-reset-flow";
import { LEVEL_THRESHOLDS, type UnlockLevel } from "@/lib/unlocks";

type SheetView = "menu" | "pulse" | "reset";

interface QuickActionSheetProps {
  onClose: () => void;
  effectiveLevel?: UnlockLevel;
  activeDays?: number;
}

export function QuickActionSheet({
  onClose,
  effectiveLevel = 1,
  activeDays = 0,
}: QuickActionSheetProps) {
  const [view, setView] = useState<SheetView>("menu");
  const sosUnlocked = effectiveLevel >= 2;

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
              {view === "pulse" && "Mood Check"}
              {view === "reset" && "SOS Reset"}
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
                  <p className="text-base font-semibold text-ink">Mood Check</p>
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
                  {sosUnlocked ? (
                    <ShieldAlert className="h-6 w-6" />
                  ) : (
                    <Lock className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-base font-semibold text-ink">
                      SOS Reset
                    </p>
                    {!sosUnlocked && (
                      <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-ink-muted">
                        Lvl 2
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-ink-secondary">
                    {sosUnlocked
                      ? "10-min cooldown + reframe + 60-Sec Reset."
                      : `${activeDays} of ${LEVEL_THRESHOLDS[2]} active days to unlock.`}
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
            >
              <SosResetFlow
                unlocked={sosUnlocked}
                activeDays={activeDays}
                requiredDays={LEVEL_THRESHOLDS[2]}
                onLogMood={() => setView("pulse")}
                onClose={onClose}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}
