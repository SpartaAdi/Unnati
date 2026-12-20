"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Check, Sun } from "lucide-react";
import { useOptionalAppData } from "@/components/app-data-provider";
import { cleanText } from "@/lib/clean-text";
import { createClient } from "@/lib/supabase/client";
import { awardXpAndStats } from "@/lib/gamification";
import type { RfbaMap } from "@/types/database";

interface MorningReadCardProps {
  profileId: string;
  rfba: RfbaMap;
  mode: "live" | "preview";
  currentXp: number;
  initialReadDone: boolean;
}

export function MorningReadCard({
  profileId,
  rfba,
  mode,
  currentXp,
  initialReadDone,
}: MorningReadCardProps) {
  const router = useRouter();
  const appData = useOptionalAppData();
  const [done, setDone] = useState(initialReadDone);
  const [xpLocal, setXpLocal] = useState(currentXp);
  const [saving, setSaving] = useState(false);

  const todayIso = new Date().toISOString().slice(0, 10);

  const feelings = (rfba.new_feelings ?? []).map(cleanText).filter(Boolean).slice(0, 3);
  const beliefs = (rfba.new_beliefs ?? []).map(cleanText).filter(Boolean).slice(0, 2);
  const actions = (rfba.daily_actions ?? []).map(cleanText).filter(Boolean).slice(0, 3);

  const handleDone = async () => {
    if (done || saving) return;
    setDone(true);
    setSaving(true);
    const nextXp = xpLocal + 15;
    setXpLocal(nextXp);
    appData?.patchProfile({
      morning_read_date: todayIso,
      say_yes_date: todayIso,
      xp: nextXp,
    });
    if (appData?.stats) {
      appData.patchStats({ xp: (appData.stats.xp ?? 0) + 15 });
    }

    try {
      if (mode !== "live") return;
      const supabase = createClient();
      if (!supabase) return;
      await supabase
        .from("user_profiles")
        .update({
          morning_read_date: todayIso,
          say_yes_date: todayIso,
        })
        .eq("id", profileId);
      await awardXpAndStats(supabase, profileId, "morning_read");
      if (appData) {
        void appData.refresh();
      } else {
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bento-card space-y-4 p-5">
      <div className="flex items-center gap-2 text-amber">
        <Sun className="h-4 w-4" />
        <h2 className="text-xs font-semibold uppercase tracking-[0.12em]">
          Morning Read
        </h2>
      </div>

      {/* 3 airy, plain-text sections: Feel / Remember / Do */}
      <div className="space-y-4">
        {feelings.length > 0 && (
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Feel
            </p>
            <p className="mt-1 text-sm font-medium leading-relaxed text-ink">
              {feelings.join(", ")}
            </p>
          </div>
        )}

        {beliefs.length > 0 && (
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Remember
            </p>
            <div className="privacy-blur mt-1 space-y-1">
              {beliefs.map((belief, i) => (
                <p
                  key={`${belief}-${i}`}
                  className="text-sm font-medium leading-relaxed text-ink"
                >
                  {belief}
                </p>
              ))}
            </div>
          </div>
        )}

        {actions.length > 0 && (
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
              Do
            </p>
            <ul className="privacy-blur mt-1 space-y-1.5">
              {actions.map((action, idx) => (
                <li
                  key={idx}
                  className="text-sm leading-relaxed text-ink-secondary"
                >
                  — {action}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="space-y-3 border-t border-border-subtle pt-4">
        <p className="text-xs leading-relaxed text-ink-secondary">
          Today&apos;s attitude: welcome tough moments calmly instead of fighting
          them.
        </p>

        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={() => void handleDone()}
          disabled={done}
          className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold transition ${
            done ? "bg-emerald text-white" : "bg-ink text-canvas"
          }`}
        >
          <Check className="h-4 w-4" strokeWidth={2.5} />
          {done ? "Done (+15 XP)" : "Done"}
        </motion.button>
      </div>
    </section>
  );
}
