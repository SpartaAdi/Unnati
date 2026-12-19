"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Check,
  ShieldAlert,
  Wind,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { PulseValence } from "@/types/database";

type SheetView = "menu" | "pulse" | "sos";

interface QuickActionSheetProps {
  onClose: () => void;
}

const QUICK_EMOTIONS: Record<PulseValence, string[]> = {
  positive: ["Grounded", "Clear", "Energized", "Grateful", "Calm"],
  negative: ["Tense", "Overwhelmed", "Irritable", "Anxious", "Drained"],
};

const SOS_STEPS = [
  { label: "Exhale long", detail: "Inhale 4s, slow exhale 6s — twice." },
  { label: "Drop shoulders", detail: "Unclench jaw, relax hands on thighs." },
  { label: "Name the story", detail: "Separate raw fact from the fear narrative." },
  { label: "Next calm move", detail: "Choose one small 2-minute grounding action." },
];

export function QuickActionSheet({ onClose }: QuickActionSheetProps) {
  const router = useRouter();
  const [view, setView] = useState<SheetView>("menu");
  const [valence, setValence] = useState<PulseValence>("positive");
  const [emotion, setEmotion] = useState("Grounded");
  const [triggerTag, setTriggerTag] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleValenceChange = (nextValence: PulseValence) => {
    setValence(nextValence);
    setEmotion(QUICK_EMOTIONS[nextValence][0]);
  };

  const handleSavePulse = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const supabase = createClient();
      if (!supabase) {
        setStatusMessage("Preview mode — connect Supabase to persist pulses.");
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setErrorMessage("Sign in on the Me tab to save pulses.");
        return;
      }

      const { error } = await supabase.from("pulse_logs").insert({
        user_id: user.id,
        valence,
        emotion,
        trigger_tag: triggerTag.trim() || null,
        note: note.trim() || null,
      });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      setStatusMessage("Pulse saved.");
      setTriggerTag("");
      setNote("");
      router.refresh();
      setTimeout(() => {
        onClose();
      }, 650);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/25 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Quick actions"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[440px] rounded-t-[2rem] border border-border-subtle bg-surface px-5 pt-3 pb-7 shadow-[0_-12px_40px_rgba(23,23,23,0.12)] safe-pb animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1.5 w-11 rounded-full bg-border-strong" />

        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {view !== "menu" && (
              <button
                type="button"
                onClick={() => {
                  setView("menu");
                  setStatusMessage(null);
                  setErrorMessage(null);
                }}
                aria-label="Back to quick actions"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-border-subtle bg-canvas text-ink transition active:scale-95"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            <h2 className="text-lg font-semibold tracking-tight text-ink">
              {view === "menu" && "Quick Capture"}
              {view === "pulse" && "Log 2S2C Pulse"}
              {view === "sos" && "SOS Reset"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sheet"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-ink-secondary transition active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {view === "menu" && (
          <div className="grid gap-3">
            <button
              type="button"
              onClick={() => setView("pulse")}
              className="flex min-h-[76px] w-full items-center gap-4 rounded-3xl border border-emerald/25 bg-emerald-soft p-4 text-left transition active:scale-[0.99]"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald text-white shadow-xs">
                <Activity className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <p className="text-base font-semibold text-ink">
                  Log 2S2C Pulse
                </p>
                <p className="text-sm text-ink-secondary">
                  Stop, Scan, Capture, Choose in under 15 seconds.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setView("sos")}
              className="flex min-h-[76px] w-full items-center gap-4 rounded-3xl border border-coral/25 bg-coral-soft p-4 text-left transition active:scale-[0.99]"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-coral text-white shadow-xs">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <p className="text-base font-semibold text-ink">SOS Reset</p>
                <p className="text-sm text-ink-secondary">
                  Fast grounding flow when a trigger spikes.
                </p>
              </div>
            </button>
          </div>
        )}

        {view === "pulse" && (
          <form onSubmit={handleSavePulse} className="space-y-4">
            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-surface-muted p-1">
              <button
                type="button"
                onClick={() => handleValenceChange("positive")}
                className={`min-h-[44px] rounded-xl text-sm font-semibold transition ${
                  valence === "positive"
                    ? "bg-emerald text-white shadow-xs"
                    : "text-ink-secondary"
                }`}
              >
                Positive
              </button>
              <button
                type="button"
                onClick={() => handleValenceChange("negative")}
                className={`min-h-[44px] rounded-xl text-sm font-semibold transition ${
                  valence === "negative"
                    ? "bg-coral text-white shadow-xs"
                    : "text-ink-secondary"
                }`}
              >
                Negative
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {QUICK_EMOTIONS[valence].map((item) => {
                const selected = emotion === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setEmotion(item)}
                    className={`min-h-[44px] rounded-full border px-4 text-sm font-medium transition ${
                      selected
                        ? "border-ink bg-ink text-white"
                        : "border-border-subtle bg-canvas text-ink-secondary"
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5">
              <input
                type="text"
                value={triggerTag}
                onChange={(e) => setTriggerTag(e.target.value)}
                placeholder="Trigger tag (optional)"
                className="min-h-[48px] w-full rounded-2xl border border-border-subtle bg-canvas px-4 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
              />
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Brief note (optional)"
                className="w-full resize-none rounded-2xl border border-border-subtle bg-canvas px-4 py-3 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
              />
            </div>

            {errorMessage && (
              <p className="rounded-2xl bg-coral-soft px-4 py-3 text-sm font-medium text-coral">
                {errorMessage}
              </p>
            )}
            {statusMessage && (
              <p className="flex items-center gap-2 rounded-2xl bg-emerald-soft px-4 py-3 text-sm font-medium text-emerald">
                <Check className="h-4 w-4" />
                {statusMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[48px] w-full rounded-2xl bg-ink px-4 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-60"
            >
              {submitting ? "Saving..." : "Save Pulse"}
            </button>
          </form>
        )}

        {view === "sos" && (
          <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-2xl bg-coral-soft p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-coral text-white">
                <Wind className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium leading-snug text-ink">
                No decision is needed for the next 90 seconds. Downshift first.
              </p>
            </div>

            <ol className="space-y-2">
              {SOS_STEPS.map((step, index) => (
                <li
                  key={step.label}
                  className="flex items-start gap-3 rounded-2xl border border-border-subtle bg-canvas px-4 py-3"
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white">
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {step.label}
                    </p>
                    <p className="text-xs text-ink-secondary">{step.detail}</p>
                  </div>
                </li>
              ))}
            </ol>

            <button
              type="button"
              onClick={() => setView("pulse")}
              className="min-h-[48px] w-full rounded-2xl bg-ink px-4 text-sm font-semibold text-white transition active:scale-[0.99]"
            >
              I&apos;m steadier — log a pulse
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
