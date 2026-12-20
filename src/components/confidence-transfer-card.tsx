"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Lock, Zap } from "lucide-react";
import { useOptionalAppData } from "@/components/app-data-provider";
import { cleanText } from "@/lib/clean-text";
import { createClient } from "@/lib/supabase/client";
import type { ConfidenceTransfer } from "@/types/database";

interface ConfidenceTransferCardProps {
  mode: "live" | "preview";
  userId: string | null;
  activePillar: string;
  unlocked: boolean;
  activeDays: number;
  requiredDays: number;
  initialTransfers: ConfidenceTransfer[];
}

export function ConfidenceTransferCard({
  mode,
  userId,
  activePillar,
  unlocked,
  activeDays,
  requiredDays,
  initialTransfers,
}: ConfidenceTransferCardProps) {
  const router = useRouter();
  const appData = useOptionalAppData();
  const [transfers, setTransfers] =
    useState<ConfidenceTransfer[]>(initialTransfers);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [sourceArea, setSourceArea] = useState("");
  const [feeling, setFeeling] = useState("");
  const [targetAction, setTargetAction] = useState("");
  const [saved, setSaved] = useState(false);

  if (!unlocked) {
    const pct = Math.min(100, Math.round((activeDays / requiredDays) * 100));
    return (
      <section className="bento-card p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-ink-muted">
            <Lock className="h-4 w-4" />
            <h2 className="text-sm font-semibold">Confidence Transfer</h2>
          </div>
          <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[10px] font-semibold text-ink-muted">
            Level 3
          </span>
        </div>
        <p className="mt-2 text-xs text-ink-secondary">
          {activeDays} of {requiredDays} active days to unlock certainty mapping.
        </p>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
          <div
            className="h-full rounded-full bg-amber transition-all"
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

  const handleSave = async () => {
    if (!sourceArea.trim() || !feeling.trim() || !targetAction.trim()) return;

    const optimistic: ConfidenceTransfer = {
      id: `temp-${Date.now()}`,
      user_id: userId ?? "preview-user",
      source_area: sourceArea.trim(),
      certainty_feeling: feeling.trim(),
      target_action: targetAction.trim(),
      created_at: new Date().toISOString(),
    };
    setTransfers((prev) => [optimistic, ...prev]);
    appData?.prependTransfer(optimistic);
    setSaved(true);
    setSourceArea("");
    setFeeling("");
    setTargetAction("");
    setStep(1);

    if (mode !== "live" || !userId) return;
    const supabase = createClient();
    if (!supabase) return;
    const { data } = await supabase
      .from("confidence_transfers")
      .insert({
        user_id: userId,
        source_area: optimistic.source_area,
        certainty_feeling: optimistic.certainty_feeling,
        target_action: optimistic.target_action,
      })
      .select("*")
      .single();
    if (data) {
      setTransfers((prev) =>
        prev.map((t) => (t.id === optimistic.id ? data : t)),
      );
      appData?.prependTransfer(data);
    }
    if (!appData) router.refresh();
  };

  const latest = transfers[0];

  return (
    <section className="bento-card p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-amber">
          <Zap className="h-4 w-4" />
          <h2 className="text-sm font-semibold text-ink">
            Confidence Transfer
          </h2>
        </div>
        <span className="rounded-full bg-amber-soft px-2.5 py-0.5 text-[10px] font-semibold text-amber">
          Step {step}/3
        </span>
      </div>

      <p className="mb-3 text-xs text-ink-secondary">
        Borrow certainty from somewhere you&apos;re already strong and apply it
        to <span className="font-semibold text-ink">{activePillar}</span>.
      </p>

      {step === 1 && (
        <div className="space-y-2.5">
          <input
            type="text"
            value={sourceArea}
            onChange={(e) => {
              setSaved(false);
              setSourceArea(e.target.value);
            }}
            placeholder="1. Where do you already feel capable & calm?"
            className="min-h-[46px] w-full rounded-2xl border border-border-subtle bg-canvas px-4 text-base text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
          />
          <button
            type="button"
            disabled={!sourceArea.trim()}
            onClick={() => setStep(2)}
            className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl bg-ink text-xs font-semibold text-canvas disabled:opacity-45"
          >
            Next <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-2.5">
          <input
            type="text"
            value={feeling}
            onChange={(e) => setFeeling(e.target.value)}
            placeholder="2. How does your body feel there? (e.g., steady, patient)"
            className="min-h-[46px] w-full rounded-2xl border border-border-subtle bg-canvas px-4 text-base text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="min-h-[44px] rounded-2xl border border-border-subtle bg-canvas text-xs font-semibold text-ink-secondary"
            >
              Back
            </button>
            <button
              type="button"
              disabled={!feeling.trim()}
              onClick={() => setStep(3)}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-ink text-xs font-semibold text-canvas disabled:opacity-45"
            >
              Next <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-2.5">
          <input
            type="text"
            value={targetAction}
            onChange={(e) => setTargetAction(e.target.value)}
            placeholder={`3. Bring that energy into 1 ${activePillar} step today`}
            className="min-h-[46px] w-full rounded-2xl border border-border-subtle bg-canvas px-4 text-base text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="min-h-[44px] rounded-2xl border border-border-subtle bg-canvas text-xs font-semibold text-ink-secondary"
            >
              Back
            </button>
            <button
              type="button"
              disabled={!targetAction.trim()}
              onClick={() => void handleSave()}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-emerald text-xs font-semibold text-white disabled:opacity-45"
            >
              <Check className="h-3.5 w-3.5" /> Save Map
            </button>
          </div>
        </div>
      )}

      {saved && latest && (
        <p className="mt-3 rounded-2xl bg-emerald-soft px-3.5 py-2.5 text-xs font-medium text-emerald">
          Confidence Transfer saved!
        </p>
      )}

      {latest && (
        <div className="mt-4 rounded-2xl border border-border-subtle bg-canvas p-3.5 text-xs leading-relaxed">
          <p className="text-ink-muted">Latest transfer</p>
          <p className="privacy-blur mt-1 font-medium text-ink">
            Bring <span className="text-amber">{cleanText(latest.certainty_feeling)}</span>{" "}
            from <span className="font-semibold">{cleanText(latest.source_area)}</span> →{" "}
            {cleanText(latest.target_action)}
          </p>
        </div>
      )}
    </section>
  );
}
