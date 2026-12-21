"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { motion } from "framer-motion";
import { Check, Plus, X } from "lucide-react";
import { VoiceInput } from "@/components/voice-field";
import { cleanText } from "@/lib/clean-text";
import type { PulseLog, PulseValence } from "@/types/database";

export const DEFAULT_EMOTIONS: Record<PulseValence, readonly string[]> = {
  positive: [
    "Calm",
    "Steady",
    "Grounded",
    "Focused",
    "Clear",
    "Confident",
    "Grateful",
    "Energized",
    "Content",
    "Relieved",
  ],
  negative: [
    "Frustrated",
    "Overthinking",
    "Anxious",
    "Insecure",
    "Irritable",
    "Drained",
    "Overwhelmed",
    "Restless",
    "Defensive",
    "Low",
  ],
};

const FREQ_STORAGE_KEY = "unnati_emotion_freq_v1";
const emptySubscribe = () => () => {};

type EmotionFreqMap = Record<PulseValence, Record<string, number>>;

function readLocalFreq(): EmotionFreqMap {
  if (typeof window === "undefined") {
    return { positive: {}, negative: {} };
  }
  try {
    const raw = window.localStorage.getItem(FREQ_STORAGE_KEY);
    if (!raw) return { positive: {}, negative: {} };
    const parsed = JSON.parse(raw) as Partial<EmotionFreqMap>;
    return {
      positive:
        parsed.positive && typeof parsed.positive === "object"
          ? parsed.positive
          : {},
      negative:
        parsed.negative && typeof parsed.negative === "object"
          ? parsed.negative
          : {},
    };
  } catch {
    return { positive: {}, negative: {} };
  }
}

export function recordEmotionUse(valence: PulseValence, emotion: string) {
  if (typeof window === "undefined") return;
  const label = cleanText(emotion);
  if (!label) return;
  try {
    const current = readLocalFreq();
    const bucket = { ...current[valence] };
    bucket[label] = (bucket[label] ?? 0) + 1;
    current[valence] = bucket;
    window.localStorage.setItem(FREQ_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore quota errors
  }
}

/**
 * Pure helper: pin the user's top 4 most-used emotions first, keeping remaining
 * defaults in their original order.
 */
export function sortEmotionsByFrequency(
  valence: PulseValence,
  counts: Record<string, number>,
): string[] {
  const defaults = DEFAULT_EMOTIONS[valence];
  const defaultIndex = new Map<string, number>(
    defaults.map((item, idx) => [item.toLowerCase(), idx]),
  );

  // Merge canonical defaults with any counts matching them (ignore custom-only words from crowding top 4 unless used frequently — wait: include custom words in top 4 if used!).
  const canonicalByLower = new Map<string, string>();
  for (const d of defaults) canonicalByLower.set(d.toLowerCase(), d);

  const normalizedCounts = new Map<string, number>();
  for (const [rawLabel, count] of Object.entries(counts)) {
    const trimmed = cleanText(rawLabel);
    if (!trimmed || !Number.isFinite(count) || count <= 0) continue;
    const key = trimmed.toLowerCase();
    if (!canonicalByLower.has(key)) {
      canonicalByLower.set(key, trimmed);
    }
    normalizedCounts.set(key, (normalizedCounts.get(key) ?? 0) + count);
  }

  const topUsed = Array.from(normalizedCounts.entries())
    .sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      const ia = defaultIndex.get(a[0]) ?? 999;
      const ib = defaultIndex.get(b[0]) ?? 999;
      return ia - ib;
    })
    .slice(0, 4)
    .map(([key]) => canonicalByLower.get(key)!)
    .filter(Boolean);

  const topSet = new Set(topUsed.map((label) => label.toLowerCase()));
  const rest = defaults.filter((d) => !topSet.has(d.toLowerCase()));
  return [...topUsed, ...rest];
}

interface EmotionPickerProps {
  valence: PulseValence;
  recentPulses?: PulseLog[];
  selectedEmotion?: string | null;
  promptLabel?: string;
  onSelect: (emotion: string) => void;
}

export function EmotionPicker({
  valence,
  recentPulses = [],
  selectedEmotion = null,
  promptLabel = "Select 1 feeling",
  onSelect,
}: EmotionPickerProps) {
  const [showOther, setShowOther] = useState(false);
  const [customEmotion, setCustomEmotion] = useState("");
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const orderedEmotions = useMemo(() => {
    const merged: Record<string, number> = {};
    if (mounted) {
      const local = readLocalFreq()[valence];
      for (const [k, v] of Object.entries(local)) {
        merged[k] = (merged[k] ?? 0) + v;
      }
    }
    const pulseCounts: Record<string, number> = {};
    for (const p of recentPulses) {
      if (p.valence === valence && p.emotion) {
        const label = cleanText(p.emotion);
        pulseCounts[label] = (pulseCounts[label] ?? 0) + 1;
      }
    }
    for (const [k, v] of Object.entries(pulseCounts)) {
      merged[k] = Math.max(merged[k] ?? 0, v);
    }
    return sortEmotionsByFrequency(valence, merged);
  }, [valence, recentPulses, mounted]);

  const displayEmotions = useMemo(() => {
    const cleanSelected = selectedEmotion ? cleanText(selectedEmotion) : "";
    if (
      cleanSelected &&
      !orderedEmotions.some(
        (item) => item.toLowerCase() === cleanSelected.toLowerCase(),
      )
    ) {
      return [cleanSelected, ...orderedEmotions];
    }
    return orderedEmotions;
  }, [orderedEmotions, selectedEmotion]);

  const submitCustom = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = cleanText(customEmotion).slice(0, 32);
    if (!trimmed) return;
    recordEmotionUse(valence, trimmed);
    setCustomEmotion("");
    setShowOther(false);
    onSelect(trimmed);
  };

  return (
    <div className="space-y-3">
      <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
        {promptLabel}
      </p>

      <div className="flex flex-wrap gap-2">
        {displayEmotions.map((emotion) => {
          const isSelected = Boolean(
            selectedEmotion &&
              cleanText(selectedEmotion).toLowerCase() === emotion.toLowerCase(),
          );
          return (
            <motion.button
              key={emotion}
              type="button"
              whileTap={{ scale: 0.92 }}
              aria-pressed={isSelected}
              onClick={() => {
                recordEmotionUse(valence, emotion);
                onSelect(emotion);
              }}
              className={`min-h-[44px] rounded-full border px-3.5 text-sm font-semibold transition ${
                isSelected
                  ? valence === "positive"
                    ? "border-emerald bg-emerald text-white shadow-sm"
                    : "border-coral bg-coral text-white shadow-sm"
                  : valence === "positive"
                    ? "border-emerald/30 bg-surface text-ink hover:bg-emerald-soft"
                    : "border-coral/30 bg-surface text-ink hover:bg-coral-soft"
              }`}
            >
              {emotion}
            </motion.button>
          );
        })}

        <button
          type="button"
          onClick={() => setShowOther((v) => !v)}
          aria-expanded={showOther}
          className={`inline-flex min-h-[44px] items-center gap-1 rounded-full border border-dashed px-3.5 text-sm font-semibold transition active:scale-95 ${
            showOther
              ? "border-ink bg-ink text-canvas"
              : "border-border-strong bg-canvas text-ink-secondary hover:text-ink"
          }`}
        >
          {showOther ? (
            <>
              <X className="h-3.5 w-3.5" />
              Close
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" />
              Other
            </>
          )}
        </button>
      </div>

      {showOther && (
        <form onSubmit={submitCustom} className="flex items-center gap-2 pt-1">
          <VoiceInput
            type="text"
            autoFocus
            value={customEmotion}
            onValueChange={setCustomEmotion}
            maxLength={32}
            placeholder="Custom feeling..."
            wrapperClassName="flex-1"
            className="min-h-[46px] rounded-2xl border border-border-subtle bg-surface px-4 text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
          />
          <button
            type="submit"
            disabled={!customEmotion.trim()}
            aria-label="Save custom feeling"
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white transition active:scale-95 disabled:opacity-40 ${
              valence === "positive" ? "bg-emerald" : "bg-coral"
            }`}
          >
            <Check className="h-5 w-5" strokeWidth={2.5} />
          </button>
        </form>
      )}
    </div>
  );
}
