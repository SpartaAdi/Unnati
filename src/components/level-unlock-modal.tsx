"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Sparkles } from "lucide-react";
import { useOptionalAppData } from "@/components/app-data-provider";
import { createClient } from "@/lib/supabase/client";
import { LEVEL_TOOLS, type UnlockLevel } from "@/lib/unlocks";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";

interface LevelUnlockModalProps {
  profileId: string;
  mode: "live" | "preview";
  newLevel: UnlockLevel;
  celebratedLevel: number;
}

export function LevelUnlockModal({
  profileId,
  mode,
  newLevel,
  celebratedLevel,
}: LevelUnlockModalProps) {
  const router = useRouter();
  const appData = useOptionalAppData();
  const [dismissed, setDismissed] = useState(false);
  const shouldShow = !dismissed && newLevel > celebratedLevel && newLevel >= 2;

  useBodyScrollLock(shouldShow);

  useEffect(() => {
    if (!shouldShow) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDismissed(true);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [shouldShow]);

  const unlockedTools = LEVEL_TOOLS.filter((tool) => tool.level === newLevel);

  const handleClose = async () => {
    setDismissed(true);
    appData?.patchProfile({ celebrated_level: newLevel });
    if (mode === "live") {
      const supabase = createClient();
      if (supabase) {
        await supabase
          .from("user_profiles")
          .update({ celebrated_level: newLevel })
          .eq("id", profileId);
        if (!appData) router.refresh();
      }
    }
  };

  return (
    <AnimatePresence>
      {shouldShow && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-5 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={`Level ${newLevel} unlocked`}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.88, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 12 }}
            transition={{ type: "spring", stiffness: 360, damping: 26 }}
            className="w-full max-w-[360px] rounded-[2rem] border border-border-subtle bg-surface p-6 text-center shadow-2xl lg:max-w-md"
          >
            <motion.div
              initial={{ scale: 0.5, rotate: -12 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 18, delay: 0.08 }}
              className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-soft text-emerald"
            >
              <Sparkles className="h-8 w-8" />
            </motion.div>

            <p className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-emerald">
              Level {newLevel} Unlocked
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-ink">
              Steady growth pays off.
            </h2>
            <p className="mt-1.5 text-sm text-ink-secondary">
              You just opened calm new tools built for your next stage.
            </p>

            <ul className="mt-5 space-y-2 text-left">
              {unlockedTools.map((tool) => (
                <li
                  key={tool.id}
                  className="flex items-start gap-2.5 rounded-2xl border border-border-subtle bg-canvas px-3.5 py-2.5"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
                  <div>
                    <p className="text-xs font-semibold text-ink">
                      {tool.name}
                    </p>
                    <p className="text-[11px] text-ink-secondary">
                      {tool.summary}
                    </p>
                  </div>
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={() => void handleClose()}
              className="mt-6 min-h-[48px] w-full rounded-2xl bg-ink px-4 text-sm font-semibold text-canvas transition active:scale-[0.99]"
            >
              Explore Level {newLevel}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
