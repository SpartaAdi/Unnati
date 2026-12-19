"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Lock,
  Sparkles,
  Sun,
  TrendingUp,
  User,
} from "lucide-react";
import { UnnatiLogo } from "@/components/unnati-logo";
import { APP_NAME, APP_TAGLINE } from "@/lib/brand";
import { createClient } from "@/lib/supabase/client";

interface AppTourProps {
  profileId?: string | null;
  mode?: "live" | "preview";
  redirectTo?: string;
}

const TOUR_CARDS = [
  {
    id: "tabs",
    eyebrow: "1 of 3 · Your Workspace",
    title: "Four calm tabs, zero clutter.",
    body: "Everything lives in one pocket-sized rhythm so you never hunt through menus.",
  },
  {
    id: "roadmap",
    eyebrow: "2 of 3 · Unlock Roadmap",
    title: "Start simple. Grow steady.",
    body: "We start with 3 simple habits on Day 1 and unlock advanced tools slowly as you level up.",
  },
  {
    id: "xp",
    eyebrow: "3 of 3 · XP & EQ",
    title: "Small reps build real calm.",
    body: "Every check-in adds XP and strengthens your Emotional Quotient (EQ) without guilt or streaks.",
  },
] as const;

export function AppTour({
  profileId,
  mode = "live",
  redirectTo = "/",
}: AppTourProps) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [finishing, setFinishing] = useState(false);

  const finishTour = async () => {
    setFinishing(true);
    try {
      if (mode === "live" && profileId) {
        const supabase = createClient();
        if (supabase) {
          await supabase
            .from("user_profiles")
            .update({ tour_completed_at: new Date().toISOString() })
            .eq("id", profileId);
        }
      }
      if (typeof window !== "undefined") {
        window.localStorage.setItem("unnati_tour_seen", "1");
      }
    } finally {
      router.replace(redirectTo);
      router.refresh();
    }
  };

  const current = TOUR_CARDS[step];
  const isLast = step === TOUR_CARDS.length - 1;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-5 pb-8 safe-pt">
      {/* Top Bar */}
      <header className="mb-6 flex items-center justify-between pt-2">
        <div className="flex items-center gap-2.5">
          <UnnatiLogo size={38} />
          <div>
            <p className="text-sm font-bold leading-none text-ink">{APP_NAME}</p>
            <p className="mt-0.5 text-[11px] font-medium text-ink-muted">
              {APP_TAGLINE}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={finishTour}
          disabled={finishing}
          className="min-h-[44px] rounded-full px-3 text-xs font-semibold text-ink-secondary transition hover:text-ink"
        >
          Skip
        </button>
      </header>

      {/* Animated Card Content */}
      <div className="flex flex-1 flex-col justify-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="bento-card p-6"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-indigo">
              {current.eyebrow}
            </p>
            <h1 className="mt-2 text-[26px] font-bold leading-tight tracking-tight text-ink">
              {current.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              {current.body}
            </p>

            {current.id === "tabs" && (
              <div className="mt-5 space-y-2.5">
                {[
                  {
                    icon: Sun,
                    tint: "bg-amber-soft text-amber",
                    label: "Today",
                    desc: "Morning read, tomorrow's 1 rule & evening check-in.",
                  },
                  {
                    icon: Compass,
                    tint: "bg-indigo-soft text-indigo",
                    label: "Blueprint",
                    desc: "Your 4 life pillars & 30-Day Rewire Plan.",
                  },
                  {
                    icon: TrendingUp,
                    tint: "bg-emerald-soft text-emerald",
                    label: "Trends",
                    desc: "Weekly mood ratio, triggers & gentle insights.",
                  },
                  {
                    icon: User,
                    tint: "bg-coral-soft text-coral",
                    label: "Me",
                    desc: "Your baseline dossier, settings & theme.",
                  },
                ].map(({ icon: Icon, tint, label, desc }) => (
                  <div
                    key={label}
                    className="flex items-center gap-3 rounded-2xl border border-border-subtle bg-canvas px-3.5 py-2.5"
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tint}`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-ink">{label}</p>
                      <p className="text-xs text-ink-secondary">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {current.id === "roadmap" && (
              <div className="mt-5 space-y-2.5">
                <div className="rounded-2xl border border-emerald/25 bg-emerald-soft p-3.5">
                  <div className="flex items-center gap-2 text-emerald">
                    <CheckCircle2 className="h-4 w-4" />
                    <p className="text-xs font-bold uppercase tracking-wider">
                      Level 1 · Active Now
                    </p>
                  </div>
                  <p className="mt-1 text-xs font-medium text-ink">
                    Morning Read · Mood Check · Evening Check-In
                  </p>
                </div>

                <div className="rounded-2xl border border-border-subtle bg-canvas p-3.5 opacity-85">
                  <div className="flex items-center gap-2 text-ink-muted">
                    <Lock className="h-3.5 w-3.5" />
                    <p className="text-xs font-bold uppercase tracking-wider">
                      Level 2 · Unlocks Soon
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary">
                    60-Sec Reset Library · Trigger Heatmaps · Weekly Review
                  </p>
                </div>

                <div className="rounded-2xl border border-border-subtle bg-canvas p-3.5 opacity-70">
                  <div className="flex items-center gap-2 text-ink-muted">
                    <Lock className="h-3.5 w-3.5" />
                    <p className="text-xs font-bold uppercase tracking-wider">
                      Level 3 · Deep Mastery
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary">
                    Long-Term Pattern Shifts · Belief Rewire History
                  </p>
                </div>
              </div>
            )}

            {current.id === "xp" && (
              <div className="mt-5 space-y-2.5">
                {[
                  { pts: "+10 XP", label: "Mood Check", color: "text-emerald bg-emerald-soft" },
                  { pts: "+15 XP", label: "Morning Read / Solo Calm", color: "text-amber bg-amber-soft" },
                  { pts: "+25 XP", label: "Evening Check-In", color: "text-indigo bg-indigo-soft" },
                  { pts: "+40 XP", label: "SOS Reset", color: "text-coral bg-coral-soft" },
                  { pts: "+50 XP", label: "Win Logged", color: "text-emerald bg-emerald-soft" },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between rounded-2xl border border-border-subtle bg-canvas px-4 py-3"
                  >
                    <p className="text-sm font-semibold text-ink">{item.label}</p>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-bold ${item.color}`}
                    >
                      {item.pts}
                    </span>
                  </div>
                ))}
                <div className="flex items-start gap-2.5 rounded-2xl bg-indigo-soft px-4 py-3">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-indigo" />
                  <p className="text-xs leading-relaxed text-ink">
                    Missed a day? Nothing resets to zero. Emotional growth is
                    measured in calm recoveries, not perfection.
                  </p>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom Controls */}
      <div className="pt-6 safe-pb">
        <div className="mb-4 flex items-center justify-center gap-2">
          {TOUR_CARDS.map((card, idx) => (
            <button
              key={card.id}
              type="button"
              aria-label={`Go to card ${idx + 1}`}
              onClick={() => setStep(idx)}
              className={`h-2 rounded-full transition-all ${
                idx === step ? "w-7 bg-ink" : "w-2 bg-border-strong"
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          disabled={finishing}
          onClick={() => (isLast ? void finishTour() : setStep((s) => s + 1))}
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-ink px-5 text-sm font-semibold text-canvas transition active:scale-[0.99] disabled:opacity-60"
        >
          {isLast ? (finishing ? "Opening Today..." : "Start Day 1") : "Next"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </main>
  );
}
