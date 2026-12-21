"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Check, CloudOff, Sparkles, Trophy, Wind } from "lucide-react";
import { useOptionalAppData } from "@/components/app-data-provider";
import { EmotionPicker } from "@/components/emotion-picker";
import { VoiceInput } from "@/components/voice-field";
import { cleanText } from "@/lib/clean-text";
import { createClient } from "@/lib/supabase/client";
import { awardXpAndStats } from "@/lib/gamification";
import { enqueueOfflinePulse } from "@/lib/offline-queue";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { PulseValence } from "@/types/database";

const TRIGGER_TAGS = [
  "Work",
  "Overthinking",
  "Feedback",
  "Money",
  "Conflict",
  "Fatigue",
] as const;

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
  embedded = false,
  onComplete,
}: PulseCheckFlowProps) {
  const router = useRouter();
  const appData = useOptionalAppData();
  const configured = isSupabaseConfigured();
  const effectiveMode: "live" | "preview" = configured ? mode : "preview";

  const [valence, setValence] = useState<PulseValence | null>(null);
  const [selectedEmotion, setSelectedEmotion] = useState<string | null>(null);
  const [triggerTag, setTriggerTag] = useState<string>("");
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(false);
  const [savedOffline, setSavedOffline] = useState(false);
  const [showBodyShift, setShowBodyShift] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [proofCard, setProofCard] = useState<{
    date: string;
    win: string;
  } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Quiet background session hydration so Positive/Negative paint in <50ms.
  const resolvedUserIdRef = useRef<string | null>(
    userId ?? appData?.userId ?? null,
  );
  const sessionPromiseRef = useRef<Promise<string | null> | null>(null);

  useEffect(() => {
    if (userId) resolvedUserIdRef.current = userId;
    else if (appData?.userId) resolvedUserIdRef.current = appData.userId;
  }, [userId, appData?.userId]);

  useEffect(() => {
    if (effectiveMode !== "live" || resolvedUserIdRef.current) return;
    const supabase = createClient();
    if (!supabase) return;

    const p = (async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session?.user?.id) {
          resolvedUserIdRef.current = session.user.id;
          return session.user.id;
        }
        const {
          data: { user },
        } = await supabase.auth.getUser();
        resolvedUserIdRef.current = user?.id ?? null;
        return resolvedUserIdRef.current;
      } catch {
        return null;
      }
    })();
    sessionPromiseRef.current = p;
  }, [effectiveMode]);

  const [bodyPrompt] = useState(
    () =>
      BODY_SHIFT_PROMPTS[
        Math.floor(Math.random() * BODY_SHIFT_PROMPTS.length)
      ],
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
    if (appData) {
      void appData.refresh();
    } else {
      router.refresh();
    }
  };

  const handleSave = (nextValence: PulseValence, emotion: string) => {
    const cleanTrigger = triggerTag.trim() || null;
    const cleanNote = note.trim() || null;
    const createdAt = new Date().toISOString();

    // Optimistic UI confirmation in <50ms
    setSelectedEmotion(emotion);
    setSaved(true);
    setSaveError(null);
    setSavedOffline(false);

    if (appData) {
      const tempId =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? `temp-${crypto.randomUUID()}`
          : `temp-${emotion}-${nextValence}`;
      appData.prependPulse({
        id: tempId,
        user_id: resolvedUserIdRef.current ?? "local",
        valence: nextValence,
        emotion,
        trigger_tag: cleanTrigger,
        note: cleanNote,
        created_at: createdAt,
      });
    }

    if (nextValence === "negative") {
      setShowBodyShift(true);
      setSecondsLeft(15);
    }

    const saveOfflineFallback = () => {
      enqueueOfflinePulse({
        valence: nextValence,
        emotion,
        trigger_tag: cleanTrigger,
        note: cleanNote,
      });
      setSavedOffline(true);
    };

    const flushPromise = (async () => {
      if (effectiveMode !== "live") return;
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        saveOfflineFallback();
        return;
      }

      try {
        const supabase = createClient();
        if (!supabase) {
          saveOfflineFallback();
          return;
        }

        // If user tapped before background auth hydration finished, wait for it silently.
        let uid = resolvedUserIdRef.current;
        if (!uid && sessionPromiseRef.current) {
          uid = await sessionPromiseRef.current;
        }
        if (!uid) {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          uid = session?.user?.id ?? null;
          if (!uid) {
            const {
              data: { user },
            } = await supabase.auth.getUser();
            uid = user?.id ?? null;
          }
          resolvedUserIdRef.current = uid;
        }

        if (!uid) {
          setSaveError("Sign in on Me to save mood checks.");
          return;
        }

        const { error } = await supabase.from("pulse_logs").insert({
          user_id: uid,
          valence: nextValence,
          emotion,
          trigger_tag: cleanTrigger,
          note: cleanNote,
          created_at: createdAt,
        });

        if (error) {
          saveOfflineFallback();
          return;
        }

        // Smart Trigger Recall (zero AI): match Wins Vault against trigger tag or emotion
        if (nextValence === "negative") {
          const lookupTerm = (cleanTrigger ?? emotion).toLowerCase();
          const { data: wins } = await supabase
            .from("wins_vault")
            .select("situation, new_behavior, created_at")
            .eq("user_id", uid)
            .order("created_at", { ascending: false })
            .limit(30);

          const matched = (wins ?? []).find(
            (w) =>
              w.situation.toLowerCase().includes(lookupTerm) ||
              w.new_behavior.toLowerCase().includes(lookupTerm),
          );

          if (matched) {
            setProofCard({
              date: new Intl.DateTimeFormat("en-US", {
                month: "short",
                day: "numeric",
              }).format(new Date(matched.created_at)),
              win: cleanText(matched.new_behavior),
            });
          }
        }

        await awardXpAndStats(supabase, uid, "mood_check");
        if (appData) {
          void appData.refresh();
        }
      } catch {
        saveOfflineFallback();
      }
    })();

    if (nextValence === "positive") {
      // Wait briefly so fast deferred inserts flush cleanly before navigating away.
      const minDelay = new Promise((r) => window.setTimeout(r, 600));
      void Promise.all([minDelay, flushPromise.catch(() => undefined)]).then(
        () => finishAndExit(),
      );
    }
  };

  return (
    <div
      className={
        embedded
          ? "space-y-4"
          : "mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-4 pb-10 safe-pt"
      }
    >
      {!embedded && (
        <header className="mb-6 flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={() => {
              if (window.history.length > 1) router.back();
              else router.push("/");
            }}
            aria-label="Back"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-border-subtle bg-surface text-ink transition active:scale-95"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
            Mood Check
          </span>
          <div className="w-11" />
        </header>
      )}

      <AnimatePresence mode="wait">
        {!saved && (
          <motion.div
            key="picker"
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.16 }}
            className="space-y-5"
          >
            {!embedded && (
              <div>
                <h1 className="text-[28px] font-bold leading-tight tracking-tight text-ink">
                  How are you right now?
                </h1>
                <p className="mt-1 text-sm text-ink-secondary">
                  Two taps. Awareness is the win (+10 XP).
                </p>
              </div>
            )}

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

            {valence && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4"
              >
                {valence === "negative" && (
                  <div>
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      Trigger tag (optional — unlocks Proof Recall)
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {TRIGGER_TAGS.map((tag) => {
                        const selected = triggerTag === tag;
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => setTriggerTag(selected ? "" : tag)}
                            className={`min-h-[44px] rounded-full border px-3.5 text-xs font-medium transition ${
                              selected
                                ? "border-coral bg-coral text-white"
                                : "border-border-subtle bg-surface text-ink-secondary"
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <VoiceInput
                  type="text"
                  value={note}
                  onValueChange={setNote}
                  maxLength={140}
                  placeholder="Optional 1-line note"
                  className="min-h-[48px] rounded-2xl border border-border-subtle bg-surface px-4 text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
                />

                <EmotionPicker
                  key={valence}
                  valence={valence}
                  recentPulses={appData?.pulses}
                  onSelect={(emotion) => handleSave(valence, emotion)}
                />
              </motion.div>
            )}
          </motion.div>
        )}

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
            {savedOffline ? (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-amber-soft px-3 py-1 text-xs font-semibold text-amber">
                <CloudOff className="h-3.5 w-3.5" />
                Saved offline · will sync
              </p>
            ) : (
              <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-emerald">
                <Sparkles className="h-3.5 w-3.5" />
                +10 XP · Keep this steady wave going.
              </p>
            )}
            {saveError && (
              <p className="mt-3 text-xs font-medium text-coral">{saveError}</p>
            )}
          </motion.div>
        )}

        {saved && showBodyShift && (
          <motion.div
            key="body-shift"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="space-y-3"
          >
            <div className="bento-card space-y-5 p-6 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-coral-soft text-coral">
                <Wind className="h-7 w-7" />
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span className="inline-flex rounded-full bg-coral-soft px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-coral">
                    Quick Body Shift · 15s
                  </span>
                  {savedOffline && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-soft px-2.5 py-1 text-[11px] font-semibold text-amber">
                      <CloudOff className="h-3 w-3" />
                      Saved offline · will sync
                    </span>
                  )}
                </div>
                <h2 className="mt-3 text-xl font-bold leading-snug text-ink">
                  {bodyPrompt}
                </h2>
                <p className="mt-1.5 text-sm text-ink-secondary">
                  Logged{" "}
                  <span className="font-semibold text-ink">
                    {selectedEmotion}
                  </span>{" "}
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
            </div>

            {/* Smart Trigger Recall Proof Card (zero AI) */}
            {proofCard && (
              <div className="flex items-start gap-2.5 rounded-3xl border border-emerald/25 bg-emerald-soft p-4">
                <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
                <p className="privacy-blur text-xs font-medium leading-relaxed text-ink">
                  <span className="font-bold text-emerald">Proof:</span> On{" "}
                  {proofCard.date}, you handled this exact trigger calmly —{" "}
                  {cleanText(proofCard.win)}
                </p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
