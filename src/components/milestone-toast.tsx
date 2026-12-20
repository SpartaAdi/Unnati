"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles, X } from "lucide-react";
import { useOptionalAppData } from "@/components/app-data-provider";
import { createClient } from "@/lib/supabase/client";

interface MilestoneToastProps {
  mode: "live" | "preview";
  userId: string | null;
  milestoneKey: string;
  title: string;
  subtitle: string;
}

export function MilestoneToast({
  mode,
  userId,
  milestoneKey,
  title,
  subtitle,
}: MilestoneToastProps) {
  const router = useRouter();
  const appData = useOptionalAppData();
  const [visible, setVisible] = useState(true);

  const dismiss = async () => {
    setVisible(false);
    appData?.patchStats({ last_milestone_key: milestoneKey });
    if (mode === "live" && userId) {
      const supabase = createClient();
      if (supabase) {
        await supabase
          .from("user_stats")
          .update({ last_milestone_key: milestoneKey })
          .eq("user_id", userId);
        if (!appData) router.refresh();
      }
    }
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: -16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12, scale: 0.96 }}
          transition={{ type: "spring", stiffness: 420, damping: 28 }}
          role="status"
          className="fixed inset-x-4 top-[max(1rem,env(safe-area-inset-top))] z-50 mx-auto flex max-w-[408px] items-start gap-3 rounded-3xl border border-emerald/30 bg-surface p-4 shadow-xl"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-soft text-emerald">
            <Sparkles className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-ink">{title}</p>
            <p className="mt-0.5 text-xs text-ink-secondary">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => void dismiss()}
            aria-label="Dismiss milestone"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-muted text-ink-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
