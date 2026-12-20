"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Lock, Plus, Trophy, X } from "lucide-react";
import { useOptionalAppData } from "@/components/app-data-provider";
import { Define } from "@/components/define";
import { cleanText } from "@/lib/clean-text";
import { createClient } from "@/lib/supabase/client";
import { awardXpAndStats } from "@/lib/gamification";
import type { WinEntry } from "@/types/database";

interface WinsVaultCardProps {
  mode: "live" | "preview";
  userId: string | null;
  unlocked: boolean;
  activeDays: number;
  requiredDays: number;
  initialWins: WinEntry[];
}

export function WinsVaultCard({
  mode,
  userId,
  unlocked,
  activeDays,
  requiredDays,
  initialWins,
}: WinsVaultCardProps) {
  const router = useRouter();
  const appData = useOptionalAppData();
  const [wins, setWins] = useState<WinEntry[]>(initialWins);
  const [adding, setAdding] = useState(false);
  const [situation, setSituation] = useState("");
  const [newBehavior, setNewBehavior] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!unlocked) {
    const pct = Math.min(100, Math.round((activeDays / requiredDays) * 100));
    return (
      <section className="bento-card p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-ink-muted">
            <Lock className="h-4 w-4" />
            <h2 className="text-sm font-semibold">Wins Vault</h2>
          </div>
          <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[10px] font-semibold text-ink-muted">
            Level 2
          </span>
        </div>
        <p className="mt-2 text-xs text-ink-secondary">
          {activeDays} of {requiredDays} active days to unlock your proof feed.
        </p>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
          <div
            className="h-full rounded-full bg-emerald transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
        <Link
          href="/me#settings"
          className="mt-3 inline-block text-xs font-semibold text-indigo hover:underline"
        >
          Unlock All in Me → Settings
        </Link>
      </section>
    );
  }

  const handleAddWin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!situation.trim() || !newBehavior.trim() || saving) return;

    const optimistic: WinEntry = {
      id: `temp-${Date.now()}`,
      user_id: userId ?? "preview-user",
      situation: situation.trim(),
      new_behavior: newBehavior.trim(),
      source: "manual",
      created_at: new Date().toISOString(),
    };

    setWins((prev) => [optimistic, ...prev]);
    appData?.prependWin(optimistic);
    setSituation("");
    setNewBehavior("");
    setAdding(false);
    setError(null);

    if (mode !== "live" || !userId) return;

    setSaving(true);
    try {
      const supabase = createClient();
      if (!supabase) return;
      const { data, error: insertError } = await supabase
        .from("wins_vault")
        .insert({
          user_id: userId,
          situation: optimistic.situation,
          new_behavior: optimistic.new_behavior,
          source: "manual",
        })
        .select("*")
        .single();

      if (insertError) {
        setError(insertError.message);
        setWins((prev) => prev.filter((w) => w.id !== optimistic.id));
        return;
      }

      if (data) {
        setWins((prev) =>
          prev.map((w) => (w.id === optimistic.id ? data : w)),
        );
        appData?.prependWin(data);
      }
      await awardXpAndStats(supabase, userId, "win_logged");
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
        <div className="flex items-center gap-2 text-emerald">
          <Trophy className="h-4 w-4" />
          <h2 className="text-sm font-semibold text-ink">
            <Define term="Reference Stacking">Wins Vault</Define>
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-border-subtle bg-canvas px-3.5 text-xs font-semibold text-ink transition active:scale-95"
        >
          {adding ? (
            <>
              <X className="h-3.5 w-3.5" />
              Close
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" />
              Log Win
            </>
          )}
        </button>
      </div>

      <p className="mb-3 text-xs text-ink-secondary">
        Same situation, new calm behavior. Reread whenever self-doubt hits.
      </p>

      {adding && (
        <motion.form
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleAddWin}
          className="mb-4 space-y-2.5 rounded-2xl border border-emerald/25 bg-emerald-soft p-3.5"
        >
          <input
            type="text"
            value={situation}
            onChange={(e) => setSituation(e.target.value)}
            maxLength={180}
            placeholder="Same situation (e.g., got curt email)"
            className="min-h-[44px] w-full rounded-xl border border-border-subtle bg-surface px-3.5 text-base text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
          />
          <input
            type="text"
            value={newBehavior}
            onChange={(e) => setNewBehavior(e.target.value)}
            maxLength={180}
            placeholder="New behavior (e.g., waited 10 min & replied calm)"
            className="min-h-[44px] w-full rounded-xl border border-border-subtle bg-surface px-3.5 text-base text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
          />
          <button
            type="submit"
            disabled={!situation.trim() || !newBehavior.trim()}
            className="min-h-[44px] w-full rounded-xl bg-ink text-xs font-semibold text-canvas disabled:opacity-45"
          >
            Save to Vault
          </button>
        </motion.form>
      )}

      {error && (
        <p className="mb-3 rounded-2xl bg-coral-soft px-3 py-2 text-xs text-coral">
          {error}
        </p>
      )}

      {wins.length === 0 ? (
        <p className="rounded-2xl bg-canvas px-4 py-5 text-center text-xs text-ink-muted">
          Check-in wins and manual logs will build up here.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {wins.slice(0, 6).map((win) => (
            <li
              key={win.id}
              className="rounded-2xl border border-border-subtle bg-canvas px-4 py-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                  {cleanText(win.situation)}
                </span>
                <span className="rounded-full bg-emerald-soft px-2 py-0.5 text-[10px] font-semibold text-emerald">
                  {win.source === "checkin" ? "Check-in" : "Manual"}
                </span>
              </div>
              <p className="privacy-blur mt-1 text-sm font-semibold leading-snug text-ink">
                {cleanText(win.new_behavior)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
