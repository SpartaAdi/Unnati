"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Check, Sparkles, Sun } from "lucide-react";
import { Define } from "@/components/define";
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
  initialSayYesDone: boolean;
  initialReadDone: boolean;
}

export function MorningReadCard({
  profileId,
  rfba,
  mode,
  currentXp,
  initialSayYesDone,
  initialReadDone,
}: MorningReadCardProps) {
  const router = useRouter();
  const appData = useOptionalAppData();
  const [sayYes, setSayYes] = useState(initialSayYesDone);
  const [done, setDone] = useState(initialReadDone);
  const [xpLocal, setXpLocal] = useState(currentXp);
  const [saving, setSaving] = useState(false);

  const todayIso = new Date().toISOString().slice(0, 10);

  const toggleSayYes = async () => {
    const next = !sayYes;
    setSayYes(next);
    appData?.patchProfile({ say_yes_date: next ? todayIso : null });
    if (mode !== "live") return;

    const supabase = createClient();
    if (!supabase) return;
    await supabase
      .from("user_profiles")
      .update({ say_yes_date: next ? todayIso : null })
      .eq("id", profileId);
  };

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
      setSayYes(true);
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
    <section className="bento-card p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-amber">
          <Sun className="h-4 w-4" />
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em]">
            Morning Read
          </h2>
        </div>
        <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[10px] font-semibold text-ink-muted">
          Level 1 Habit
        </span>
      </div>

      {/* Feelings */}
      {(rfba.new_feelings?.length ?? 0) > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {rfba.new_feelings?.map((feeling, i) => (
            <span
              key={`${feeling}-${i}`}
              className="rounded-full bg-emerald-soft px-3 py-1 text-xs font-semibold text-emerald"
            >
              {cleanText(feeling)}
            </span>
          ))}
        </div>
      )}

      {/* New Beliefs */}
      {(rfba.new_beliefs?.length ?? 0) > 0 && (
        <ul className="mt-3 space-y-1.5">
          {rfba.new_beliefs?.slice(0, 3).map((belief, i) => (
            <li
              key={`${belief}-${i}`}
              className="privacy-blur text-sm font-medium leading-snug text-ink"
            >
              “{cleanText(belief)}”
            </li>
          ))}
        </ul>
      )}

      {/* Daily Actions */}
      {(rfba.daily_actions?.length ?? 0) > 0 && (
        <ul className="mt-3 space-y-1.5 rounded-2xl bg-canvas p-3.5">
          {rfba.daily_actions?.slice(0, 3).map((action, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2.5 text-xs leading-relaxed text-ink-secondary"
            >
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber" />
              <span>{cleanText(action)}</span>
            </li>
          ))}
        </ul>
      )}

      {/* Toggles */}
      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={() => void toggleSayYes()}
          className={`flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border px-3.5 text-xs font-semibold transition ${
            sayYes
              ? "border-amber/30 bg-amber-soft text-amber"
              : "border-border-subtle bg-canvas text-ink-secondary"
          }`}
        >
          {sayYes && <Sparkles className="h-3.5 w-3.5" />}
          <span>
            <Define term="Say Yes Today">Say Yes Today</Define>
            {sayYes ? " ✓" : ""}
          </span>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={() => void handleDone()}
          disabled={done}
          className={`flex min-h-[46px] items-center justify-center gap-2 rounded-2xl px-3.5 text-xs font-semibold transition ${
            done
              ? "bg-emerald text-white"
              : "bg-ink text-canvas"
          }`}
        >
          <Check className="h-4 w-4" strokeWidth={2.5} />
          {done ? "Done (+15 XP)" : "Mark Done"}
        </motion.button>
      </div>
    </section>
  );
}
