"use client";

import { useState } from "react";
import { Check, Loader2, Pencil, Sparkles, X } from "lucide-react";
import { useOptionalAppData } from "@/components/app-data-provider";
import { Define } from "@/components/define";
import { VoiceInput } from "@/components/voice-field";
import { cleanText } from "@/lib/clean-text";
import { createClient } from "@/lib/supabase/client";
import type { DailyCheckin } from "@/types/database";

interface FocusForTomorrowCardProps {
  mode: "live" | "preview";
  latestCheckin: DailyCheckin | null;
  headingPrefix?: string;
  compact?: boolean;
  onSaved?: (nextFocus: string) => void;
  children?: React.ReactNode;
}

export function FocusForTomorrowCard({
  mode,
  latestCheckin,
  headingPrefix = "Today's 1 Focus",
  compact = false,
  onSaved,
  children,
}: FocusForTomorrowCardProps) {
  const appData = useOptionalAppData();
  const rawFocus = latestCheckin?.tomorrow_anchor
    ? cleanText(latestCheckin.tomorrow_anchor)
    : "";
  const isCustom = Boolean(latestCheckin?.tomorrow_anchor_custom);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(rawFocus);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);

  const sourceLabel = rawFocus
    ? isCustom
      ? "Custom focus"
      : "Suggested by Unnati"
    : "Not set yet";

  const handleSave = async () => {
    const trimmed = cleanText(draft).slice(0, 200);
    if (!trimmed || saving) return;

    setSaving(true);
    setError(null);
    const nowIso = new Date().toISOString();

    try {
      if (mode !== "live") {
        if (appData && latestCheckin) {
          appData.setCheckin({
            ...latestCheckin,
            tomorrow_anchor: trimmed,
            tomorrow_anchor_custom: true,
          });
        }
        setEditing(false);
        setSavedFlash(true);
        onSaved?.(trimmed);
        window.setTimeout(() => setSavedFlash(false), 1800);
        return;
      }

      const supabase = createClient();
      if (!supabase) {
        setError("Database client unavailable.");
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();
      const uid = session?.user?.id ?? appData?.userId;
      if (!uid) {
        setError("Sign in on Me to save your focus.");
        return;
      }

      if (latestCheckin && !latestCheckin.id.startsWith("temp-")) {
        const { data: updated, error: updateErr } = await supabase
          .from("daily_checkins")
          .update({
            tomorrow_anchor: trimmed,
            tomorrow_anchor_custom: true,
          })
          .eq("id", latestCheckin.id)
          .eq("user_id", uid)
          .select("*")
          .single();

        if (updateErr) {
          setError(updateErr.message);
          return;
        }
        if (appData && updated) {
          appData.setCheckin(updated);
        }
      } else {
        const nextDay = (latestCheckin?.day_number ?? 0) + 1;
        const { data: inserted, error: insertErr } = await supabase
          .from("daily_checkins")
          .upsert(
            {
              user_id: uid,
              day_number: nextDay,
              raw_input: "Custom daily focus set directly.",
              positive_count: 0,
              negative_count: 0,
              fact_vs_story: {},
              tomorrow_anchor: trimmed,
              tomorrow_anchor_custom: true,
              created_at: nowIso,
            },
            { onConflict: "user_id,day_number" },
          )
          .select("*")
          .single();

        if (insertErr) {
          setError(insertErr.message);
          return;
        }
        if (appData && inserted) {
          appData.setCheckin(inserted);
        }
      }

      setEditing(false);
      setSavedFlash(true);
      onSaved?.(trimmed);
      window.setTimeout(() => setSavedFlash(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      className={
        compact
          ? "rounded-2xl border border-indigo/20 bg-indigo-soft p-3.5"
          : "bento-card p-5"
      }
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5 text-indigo">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em]">
              <Define term="Today's 1 Focus">{headingPrefix}</Define> ·{" "}
              <span
                className={
                  isCustom ? "text-emerald" : "text-indigo"
                }
              >
                {sourceLabel}
              </span>
            </span>
          </div>
          {!compact && (
            <p className="mt-1 text-xs text-ink-muted">
              One small rule from last night&apos;s check-in to practice today.
            </p>
          )}
        </div>

        {!editing && (
          <button
            type="button"
            onClick={() => {
              setDraft(rawFocus);
              setError(null);
              setEditing(true);
            }}
            aria-label="Edit focus"
            title="Edit focus"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-surface text-ink-secondary transition hover:text-ink active:scale-95"
          >
            {savedFlash ? (
              <Check className="h-4 w-4 text-emerald" />
            ) : (
              <Pencil className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {editing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSave();
          }}
          className="mt-3 space-y-2.5"
        >
          <VoiceInput
            type="text"
            autoFocus
            value={draft}
            onValueChange={setDraft}
            maxLength={200}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setEditing(false);
                setDraft(rawFocus);
              }
            }}
            placeholder="Write your 1 focus rule..."
            className="min-h-[46px] rounded-2xl border border-border-subtle bg-surface px-3.5 text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
          />

          {error && (
            <p className="text-xs font-medium text-coral">{error}</p>
          )}

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={!draft.trim() || saving}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-ink px-3 text-xs font-semibold text-canvas transition active:scale-[0.98] disabled:opacity-45"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              Save Focus
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setDraft(rawFocus);
                setError(null);
              }}
              aria-label="Cancel editing focus"
              className="inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl border border-border-subtle bg-surface px-3 text-xs font-semibold text-ink-secondary transition hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <p
          className={`privacy-blur font-semibold leading-snug tracking-tight text-ink ${
            compact ? "mt-1.5 text-sm" : "mt-3 text-lg"
          }`}
        >
          {rawFocus ||
            "Finish tonight's check-in to get a suggestion, or tap Edit to write your own."}
        </p>
      )}

      {children && <div className="mt-4">{children}</div>}
    </section>
  );
}
