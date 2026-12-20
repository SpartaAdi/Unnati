"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2, Lock, MessageCircle, Sparkles } from "lucide-react";
import { useOptionalAppData } from "@/components/app-data-provider";
import { cleanText } from "@/lib/clean-text";
import type { MorningQuestion } from "@/types/database";

interface MorningQuestionCardProps {
  mode: "live" | "preview";
  unlocked: boolean;
  activeDays: number;
  requiredDays: number;
  initialQuestion: MorningQuestion | null;
}

export function MorningQuestionCard({
  mode,
  unlocked,
  activeDays,
  requiredDays,
  initialQuestion,
}: MorningQuestionCardProps) {
  const router = useRouter();
  const appData = useOptionalAppData();
  const [item, setItem] = useState<MorningQuestion | null>(initialQuestion);
  const [answer, setAnswer] = useState(initialQuestion?.answer ?? "");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(Boolean(initialQuestion?.answer));
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  if (!unlocked) {
    const pct = Math.min(100, Math.round((activeDays / requiredDays) * 100));
    return (
      <section className="bento-card p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-ink-muted">
            <Lock className="h-4 w-4" />
            <h2 className="text-sm font-semibold">Morning Deep Question</h2>
          </div>
          <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[10px] font-semibold text-ink-muted">
            Level 3
          </span>
        </div>
        <p className="mt-2 text-xs text-ink-secondary">
          {activeDays} of {requiredDays} active days to unlock 1 daily
          perspective question.
        </p>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
          <div
            className="h-full rounded-full bg-indigo transition-all"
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

  const handleLoadQuestion = async () => {
    if (loading || inFlightRef.current) return;
    inFlightRef.current = true;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/morning-question");
      const data = (await response.json()) as {
        error?: string;
        item?: MorningQuestion;
      };
      if (!response.ok || !data.item) {
        setError(data.error ?? "Could not load today's question.");
        return;
      }
      setItem(data.item);
      appData?.setMorningQuestion(data.item);
      setAnswer(data.item.answer ?? "");
      setSaved(Boolean(data.item.answer));
    } catch {
      setError("Network error loading question.");
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  };

  const handleSaveReply = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!item || !answer.trim() || saving) return;

    setSaving(true);
    setError(null);
    try {
      if (mode !== "live") {
        setSaved(true);
        return;
      }
      const response = await fetch("/api/morning-question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionDate: item.question_date,
          answer: answer.trim(),
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        item?: MorningQuestion;
      };
      if (!response.ok) {
        setError(data.error ?? "Could not save reply.");
        return;
      }
      if (data.item) {
        setItem(data.item);
        appData?.setMorningQuestion(data.item);
      }
      setSaved(true);
      if (!appData) router.refresh();
    } catch {
      setError("Network error saving reply.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bento-card p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-indigo">
          <MessageCircle className="h-4 w-4" />
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em]">
            Morning Deep Question
          </h2>
        </div>
        <span className="rounded-full bg-indigo-soft px-2.5 py-0.5 text-[10px] font-semibold text-indigo">
          Cached daily
        </span>
      </div>

      {!item ? (
        <div className="space-y-3">
          <p className="text-sm text-ink-secondary">
            One sharp non-work question for the day — generated once and saved.
          </p>
          <button
            type="button"
            onClick={() => void handleLoadQuestion()}
            disabled={loading || mode !== "live"}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-indigo-soft px-4 text-xs font-semibold text-indigo transition active:scale-[0.99] disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                Reveal Today&apos;s Question
              </>
            )}
          </button>
        </div>
      ) : (
        <form onSubmit={handleSaveReply} className="space-y-3">
          <p className="privacy-blur text-base font-semibold leading-snug text-ink">
            {cleanText(item.question)}
          </p>

          <textarea
            rows={2}
            value={answer}
            onChange={(e) => {
              setAnswer(e.target.value);
              setSaved(false);
            }}
            placeholder="Optional short journal reply..."
            className="privacy-blur w-full resize-none rounded-2xl border border-border-subtle bg-canvas px-3.5 py-2.5 text-base text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
          />

          <button
            type="submit"
            disabled={!answer.trim() || saving || saved}
            className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl px-4 text-xs font-semibold transition ${
              saved
                ? "bg-emerald-soft text-emerald"
                : "bg-ink text-canvas disabled:opacity-45"
            }`}
          >
            {saved ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Saved for today
              </>
            ) : saving ? (
              "Saving..."
            ) : (
              "Save Reply"
            )}
          </button>
        </form>
      )}

      {error && (
        <p className="mt-2.5 rounded-2xl bg-coral-soft px-3 py-2 text-xs text-coral">
          {error}
        </p>
      )}
    </section>
  );
}
