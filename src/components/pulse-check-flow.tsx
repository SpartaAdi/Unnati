"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Check, Sparkles, Wind } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { PulseValence } from "@/types/database";

const EMOTIONS: Record<PulseValence, string[]> = {
  positive: ["Calm", "Clear", "Grounded", "Grateful", "Energized", "Steady"],
  negative: ["Tense", "Overthinking", "Drained", "Frustrated", "Anxious", "Restless"],
};

const BODY_SHIFT_PROMPTS = [
  "Stand up, drop shoulders, 3 slow breaths.",
  "Unclench your jaw and exhale longer than you inhale.",
  "Look far across the room and let your gaze soften.",
];

interface PulseCheckFlowProps {
  mode?: "live" | "preview";
  userId?: string | null;
  currentXp?: number;
  embedded?: boolean;
  onComplete?: () => void;
}

export function PulseCheckFlow({
  mode = "live",
  userId,
  currentXp = 0,
  embedded = false,
  onComplete,
}: PulseCheckFlowProps) {
  const router = useRouter();
  const [valence, setValence] = useState<PulseValence | null>(null);
  const [selectedEmotion, setSelectedEmotion] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(false);
  const [showBodyShift, setShowBodyShift] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [bodyPrompt] = useState(
    () => BODY_SHIFT_PROMPTS[Math.floor(Math.random() * BODY_SHIFT_PROMPTS.length)],
  );

  useEffect(() => {
    if (!showBodyShift || secondsLeft <= 0) return;
    const timer = window.setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [showBodyShift, secondsLeft]);

  const finishAndExit = () => {
    if (onComplete) {
      onComplete();
    } else {
      router.push("/");
    }
    router.refresh();
  };

  const handleSave = (nextValence: PulseValence, emotion: string) => {
    // Optimistic UI confirmation in <50ms
    setSelectedEmotion(emotion);
    setSaved(true);
    setSaveError(null);

    if (nextValence === "negative") {
      setShowBodyShift(true);
      setSecondsLeft(15);
    }

    // Persist asynchronously without blocking feedback
    if (mode === "live") {
      void (async () => {
        try {
          const supabase = createClient();
          if (!supabase) return;

          let uid = userId;
          if (!uid) {
            const { data } = await supabase.auth.getUser();
            uid = data.user?.id ?? null;
          }
          if (!uid) {
            setSaveError("Sign in on Me to save mood checks.");
            return;
          }

          const { error } = await supabase.from("pulse_logs").insert({
            user_id: uid,
            valence: nextValence,
            emotion,
            note: note.trim() || null,
          });

          if (error) {
            setSaveError(error.message);
            return;
          }

          const nextXp = currentXp + 10;
          const nextLevel = Math.max(1, Math.floor(nextXp / 200) + 1);
          await supabase
            .from("user_profiles")
            .update({ xp: nextXp, level: nextLevel })
            .eq("id", uid);

          router.refresh();
        } catch {
          setSaveError("Could not sync right now — check connection.");
        }
      })();
    }

    if (nextValence === "positive") {
      window.setTimeout(() => {
        finishAndExit();
      }, 650);
    }
  };

  return (
    <div className={embedded ? "space-y-4" : "mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-4 pb-10 safe-pt"}>
      {!embedded && (
        <header className="mb-6 flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={() => router.back()}
            aria-label="Back"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-border-subtle bg-surface text-ink transition active:scale-95"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
            2-Hour Mood Check
          </span>
          <div className="w-11" />
        </header>
      )}

      <AnimatePresence mode="wait">
        {!saved && (
          <motion.div
            key="picker"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="space-y-5"
          >
            {!embedded && (
              <div>
                <h1 className="text-[28px] font-bold leading-tight tracking-tight text-ink">
                  How are you right now?
                </h1>
                <p className="mt-1 text-sm text-ink-secondary">
                  Two taps. No overthinking.
                </p>
              </div>
            )}

            {/* Tap 1: Valence */}
            <div className="grid grid-cols-2 gap-3">
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => setValence("positive")}
                className={`flex min-h-[104px] flex-col items-center justify-center gap-2 rounded-3xl border-2 p-4 transition ${
                  valence === "positive"
                    ? "border-emerald bg-emerald text-white shadow-lg"
                    : "border-emerald/25 bg-emerald-soft text-emerald"
                }`}
              >
                <span className="text-2xl">☀</span>
                <span className="text-base font-bold">Positive</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => setValence("negative")}
                className={`flex min-h-[104px] flex-col items-center justify-center gap-2 rounded-3xl border-2 p-4 transition ${
                  valence === "negative"
                    ? "border-coral bg-coral text-white shadow-lg"
                    : "border-coral/25 bg-coral-soft text-coral"
                }`}
              >
                <span className="text-2xl">◌</span>
                <span className="text-base font-bold">Negative</span>
              </motion.button>
            </div>

            {/* Optional 1-line note */}
            {valence && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4"
              >
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={140}
                  placeholder="Optional 1-line note (e.g., short reply at work)"
                  className="min-h-[48px] w-full rounded-2xl border border-border-subtle bg-surface px-4 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
                />

                <div>
                  <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Tap 1 feeling to save instantly
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {EMOTIONS[valence].map((emotion) => (
                      <motion.button
                        key={emotion}
                        type="button"
                        whileTap={{ scale: 0.92 }}
                        onClick={() => handleSave(valence, emotion)}
                        className={`min-h-[46px] rounded-full border px-4 text-sm font-semibold transition ${
                          valence === "positive"
                            ? "border-emerald/30 bg-surface text-ink hover:bg-emerald-soft"
                            : "border-coral/30 bg-surface text-ink hover:bg-coral-soft"
                        }`}
                      >
                        {emotion}
                      </motion.button>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </motion.div>
        )}

        {/* Saved Positive Confirmation */}
        {saved && !showBodyShift && (
          <motion.div
            key="saved-positive"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", stiffness: 420, damping: 28 }}
            className="bento-card flex flex-col items-center p-8 text-center"
          >
            <motion.div
              initial={{ scale: 0.6 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 460, damping: 20 }}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald text-white shadow-lg"
            >
              <Check className="h-8 w-8" strokeWidth={2.75} />
            </motion.div>
            <h2 className="mt-4 text-xl font-bold text-ink">
              Logged: {selectedEmotion}
            </h2>
            <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-emerald">
              <Sparkles className="h-3.5 w-3.5" />
              +10 XP · Keep this steady wave going.
            </p>
            {saveError && (
              <p className="mt-3 text-xs font-medium text-coral">{saveError}</p>
            )}
          </motion.div>
        )}

        {/* Negative → Immediate 15-sec Quick Body Shift */}
        {saved && showBodyShift && (
          <motion.div
            key="body-shift"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="bento-card space-y-5 p-6 text-center"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-coral-soft text-coral">
              <Wind className="h-7 w-7" />
            </div>

            <div>
              <span className="inline-flex rounded-full bg-coral-soft px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-coral">
                Quick Body Shift · 15s
              </span>
              <h2 className="mt-3 text-xl font-bold leading-snug text-ink">
                {bodyPrompt}
              </h2>
              <p className="mt-1.5 text-sm text-ink-secondary">
                Logged <span className="font-semibold text-ink">{selectedEmotion}</span>{" "}
                (+10 XP). Reset your body before thinking about it.
              </p>
            </div>

            <div className="space-y-2">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
                <motion.div
                  className="h-full rounded-full bg-coral"
                  initial={{ width: "100%" }}
                  animate={{ width: `${(secondsLeft / 15) * 100}%` }}
                  transition={{ duration: 0.9, ease: "linear" }}
                />
              </div>
              <p className="text-xs font-semibold tabular-nums text-ink-muted">
                {secondsLeft > 0 ? `${secondsLeft}s remaining` : "Body shifted ✓"}
              </p>
            </div>

            {saveError && (
              <p className="rounded-2xl bg-coral-soft px-3 py-2 text-xs font-medium text-coral">
                {saveError}
              </p>
            )}

            <button
              type="button"
              onClick={finishAndExit}
              className="min-h-[48px] w-full rounded-2xl bg-ink px-4 text-sm font-semibold text-canvas transition active:scale-[0.99]"
            >
              {secondsLeft > 0 ? "Done early" : "Back to Today"}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
