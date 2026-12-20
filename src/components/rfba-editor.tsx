"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  GitBranch,
  HeartPulse,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useOptionalAppData } from "@/components/app-data-provider";
import { Define } from "@/components/define";
import { cleanText } from "@/lib/clean-text";
import { resolveFeelingShifts } from "@/lib/feeling-shifts";
import type { RfbaMap } from "@/types/database";

interface RfbaEditorProps {
  profileId: string;
  initialMap: RfbaMap;
  mode: "live" | "preview";
}

function listToLines(items?: string[]) {
  return (items ?? []).join("\n");
}

function linesToList(text: string) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export function RfbaEditor({ profileId, initialMap, mode }: RfbaEditorProps) {
  const router = useRouter();
  const appData = useOptionalAppData();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [result, setResult] = useState(initialMap.result ?? "");
  const [oldFeelings, setOldFeelings] = useState(
    listToLines(initialMap.old_feelings),
  );
  const [newFeelings, setNewFeelings] = useState(
    listToLines(initialMap.new_feelings),
  );
  const [oldBeliefs, setOldBeliefs] = useState(
    listToLines(initialMap.old_beliefs),
  );
  const [newBeliefs, setNewBeliefs] = useState(
    listToLines(initialMap.new_beliefs),
  );
  const [dailyActions, setDailyActions] = useState<string[]>(
    initialMap.daily_actions?.length ? initialMap.daily_actions : [""],
  );
  const [healthMaintenance, setHealthMaintenance] = useState(
    initialMap.health_maintenance ?? "",
  );

  const handleCancel = () => {
    setResult(initialMap.result ?? "");
    setOldFeelings(listToLines(initialMap.old_feelings));
    setNewFeelings(listToLines(initialMap.new_feelings));
    setOldBeliefs(listToLines(initialMap.old_beliefs));
    setNewBeliefs(listToLines(initialMap.new_beliefs));
    setDailyActions(
      initialMap.daily_actions?.length ? initialMap.daily_actions : [""],
    );
    setHealthMaintenance(initialMap.health_maintenance ?? "");
    setError(null);
    setEditing(false);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSavedToast(null);

    const nextMap: RfbaMap = {
      result: cleanText(result),
      old_feelings: linesToList(oldFeelings).map(cleanText),
      new_feelings: linesToList(newFeelings).map(cleanText),
      old_beliefs: linesToList(oldBeliefs).map(cleanText),
      new_beliefs: linesToList(newBeliefs).map(cleanText),
      daily_actions: dailyActions.map((a) => cleanText(a)).filter(Boolean),
      health_maintenance: cleanText(healthMaintenance),
    };

    try {
      if (mode !== "live") {
        setSavedToast("Preview mode — connect Supabase to persist edits.");
        setEditing(false);
        return;
      }

      const supabase = createClient();
      if (!supabase) {
        setError("Supabase client unavailable.");
        return;
      }

      const { error: updateError } = await supabase
        .from("user_profiles")
        .update({ rfba_map: nextMap })
        .eq("id", profileId);

      if (updateError) {
        setError(updateError.message);
        return;
      }

      appData?.patchProfile({ rfba_map: nextMap });
      setSavedToast("30-Day Rewire Plan updated.");
      setEditing(false);
      if (!appData) router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const updateAction = (index: number, value: string) => {
    setDailyActions((prev) =>
      prev.map((item, i) => (i === index ? value : item)),
    );
  };

  const removeAction = (index: number) => {
    setDailyActions((prev) =>
      prev.length <= 1 ? [""] : prev.filter((_, i) => i !== index),
    );
  };

  return (
    <section className="bento-card p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-indigo" />
          <h2 className="text-sm font-semibold text-ink">
            <Define term="30-Day Rewire Plan">30-Day Rewire Plan</Define>
          </h2>
        </div>

        {!editing ? (
          <button
            type="button"
            onClick={() => {
              setSavedToast(null);
              setEditing(true);
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-border-subtle bg-canvas px-4 text-xs font-semibold text-ink transition active:scale-95"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </button>
        ) : (
          <button
            type="button"
            onClick={handleCancel}
            aria-label="Cancel editing"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-ink-secondary transition active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {savedToast && !editing && (
        <p className="mb-3 flex items-center gap-2 rounded-2xl bg-emerald-soft px-3.5 py-2.5 text-xs font-semibold text-emerald">
          <Check className="h-4 w-4" />
          {savedToast}
        </p>
      )}

      {!editing ? (
        <div className="space-y-3">
          {/* Result */}
          <div className="rounded-2xl border border-border-subtle bg-canvas px-4 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              R · 30-Day Result
            </p>
            <p className="privacy-blur mt-1 text-sm font-medium leading-relaxed text-ink">
              {cleanText(initialMap.result) || "Define your measurable 30-day result."}
            </p>
          </div>

          {/* Feelings shift */}
          <div className="rounded-2xl border border-border-subtle bg-canvas px-4 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              F · Feeling Shifts
            </p>
            <ul className="mt-2.5 space-y-2.5">
              {resolveFeelingShifts(initialMap).map((shift, idx) => (
                <li
                  key={`${shift.from}-${shift.to}-${idx}`}
                  className="border-t border-border-subtle pt-2 first:border-t-0 first:pt-0"
                >
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                    <span className="text-coral">{shift.from}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                    <span className="text-emerald">{shift.to}</span>
                  </div>
                  <p className="privacy-blur mt-1 text-xs leading-relaxed text-ink-secondary">
                    <span className="font-semibold text-ink">
                      How to shift it (30-sec step):
                    </span>{" "}
                    {shift.step}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          {/* Beliefs shift */}
          <div className="rounded-2xl border border-border-subtle bg-canvas px-4 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              B · Beliefs Shift
            </p>
            <div className="privacy-blur mt-2 space-y-2">
              {(initialMap.old_beliefs ?? []).map((belief, i) => (
                <p
                  key={`${belief}-${i}`}
                  className="text-xs leading-snug text-ink-muted line-through decoration-coral/50"
                >
                  {cleanText(belief)}
                </p>
              ))}
              {(initialMap.new_beliefs ?? []).map((belief, i) => (
                <p
                  key={`${belief}-${i}`}
                  className="text-xs font-semibold leading-snug text-ink"
                >
                  {cleanText(belief)}
                </p>
              ))}
            </div>
          </div>

          {/* Daily Actions */}
          <div className="rounded-2xl border border-border-subtle bg-canvas px-4 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              A · Daily Actions
            </p>
            <ul className="mt-2 space-y-1.5">
              {(initialMap.daily_actions ?? []).map((action, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-sm text-ink"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald" />
                  <span>{cleanText(action)}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Health Baseline Rule */}
          {initialMap.health_maintenance && (
            <div className="flex items-start gap-3 rounded-2xl bg-emerald-soft px-4 py-3.5">
              <HeartPulse className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald">
                  Health Baseline Rule
                </p>
                <p className="mt-0.5 text-xs font-medium leading-relaxed text-ink">
                  {cleanText(initialMap.health_maintenance)}
                </p>
              </div>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              30-Day Result
            </label>
            <textarea
              rows={2}
              value={result}
              onChange={(e) => setResult(e.target.value)}
              className="w-full resize-none rounded-2xl border border-border-subtle bg-canvas px-3.5 py-2.5 text-base text-ink focus:border-ink focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-coral">
                Old Feelings
              </label>
              <textarea
                rows={3}
                value={oldFeelings}
                onChange={(e) => setOldFeelings(e.target.value)}
                placeholder="One per line"
                className="w-full resize-none rounded-2xl border border-border-subtle bg-canvas px-3 py-2 text-base text-ink focus:border-ink focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-emerald">
                New Feelings
              </label>
              <textarea
                rows={3}
                value={newFeelings}
                onChange={(e) => setNewFeelings(e.target.value)}
                placeholder="One per line"
                className="w-full resize-none rounded-2xl border border-border-subtle bg-canvas px-3 py-2 text-base text-ink focus:border-ink focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Old Beliefs (one per line)
            </label>
            <textarea
              rows={2}
              value={oldBeliefs}
              onChange={(e) => setOldBeliefs(e.target.value)}
              className="w-full resize-none rounded-2xl border border-border-subtle bg-canvas px-3.5 py-2.5 text-base text-ink focus:border-ink focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              New Beliefs (one per line)
            </label>
            <textarea
              rows={2}
              value={newBeliefs}
              onChange={(e) => setNewBeliefs(e.target.value)}
              className="w-full resize-none rounded-2xl border border-border-subtle bg-canvas px-3.5 py-2.5 text-base text-ink focus:border-ink focus:outline-none"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Daily Actions
              </label>
              <button
                type="button"
                onClick={() => setDailyActions((prev) => [...prev, ""])}
                className="inline-flex min-h-[44px] items-center gap-1 px-2 text-xs font-semibold text-indigo"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
            <div className="space-y-2">
              {dailyActions.map((action, index) => (
                <div key={index} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={action}
                    onChange={(e) => updateAction(index, e.target.value)}
                    placeholder="Small daily action"
                    className="min-h-[44px] flex-1 rounded-2xl border border-border-subtle bg-canvas px-3.5 text-base text-ink focus:border-ink focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeAction(index)}
                    aria-label="Remove action"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface-muted text-ink-muted transition hover:text-coral"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-emerald">
              Health Baseline Rule
            </label>
            <textarea
              rows={2}
              value={healthMaintenance}
              onChange={(e) => setHealthMaintenance(e.target.value)}
              className="w-full resize-none rounded-2xl border border-border-subtle bg-canvas px-3.5 py-2.5 text-base text-ink focus:border-ink focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-2xl bg-coral-soft px-3.5 py-2.5 text-xs font-medium text-coral">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="min-h-[48px] w-full rounded-2xl bg-ink px-4 text-sm font-semibold text-canvas transition active:scale-[0.99] disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save 30-Day Plan"}
          </button>
        </form>
      )}
    </section>
  );
}
