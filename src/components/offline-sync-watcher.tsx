"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { CloudUpload } from "lucide-react";
import { useOptionalAppData } from "@/components/app-data-provider";
import { createClient } from "@/lib/supabase/client";
import { awardXpAndStats } from "@/lib/gamification";
import { getOfflineQueue, saveOfflineQueue } from "@/lib/offline-queue";

export function OfflineSyncWatcher({ userId }: { userId: string | null }) {
  const router = useRouter();
  const appData = useOptionalAppData();
  const refreshAppData = appData?.refresh;
  const [syncedCount, setSyncedCount] = useState<number | null>(null);

  useEffect(() => {
    if (!userId) return;

    const flush = async () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      const queue = getOfflineQueue();
      if (queue.length === 0) return;

      const supabase = createClient();
      if (!supabase) return;

      const remaining = [];
      let synced = 0;

      for (const item of queue) {
        const { error } = await supabase.from("pulse_logs").insert({
          user_id: userId,
          valence: item.valence,
          emotion: item.emotion,
          trigger_tag: item.trigger_tag,
          note: item.note,
          created_at: item.created_at,
        });
        if (error) {
          remaining.push(item);
        } else {
          synced += 1;
          await awardXpAndStats(supabase, userId, "mood_check");
        }
      }

      saveOfflineQueue(remaining);
      if (synced > 0) {
        setSyncedCount(synced);
        if (refreshAppData) {
          void refreshAppData();
        } else {
          router.refresh();
        }
        window.setTimeout(() => setSyncedCount(null), 3200);
      }
    };

    void flush();
    window.addEventListener("online", flush);
    return () => window.removeEventListener("online", flush);
  }, [userId, router, refreshAppData]);

  return (
    <AnimatePresence>
      {syncedCount !== null && (
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          className="fixed inset-x-4 top-[max(1rem,env(safe-area-inset-top))] z-50 mx-auto flex max-w-[340px] items-center justify-center gap-2 rounded-full bg-emerald px-4 py-2.5 text-xs font-semibold text-white shadow-lg"
        >
          <CloudUpload className="h-3.5 w-3.5" />
          Synced {syncedCount} offline Mood Check{syncedCount === 1 ? "" : "s"}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
