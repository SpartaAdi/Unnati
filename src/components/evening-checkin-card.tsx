"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Check, Loader2, Moon, Sparkles } from "lucide-react";
import { useOptionalAppData } from "@/components/app-data-provider";
import { Define } from "@/components/define";
import { FocusForTomorrowCard } from "@/components/focus-for-tomorrow-card";
import { VoiceTextarea } from "@/components/voice-field";
import { cleanText } from "@/lib/clean-text";
import type { DailyCheckin } from "@/types/database";

interface EveningCheckinCardProps {
  mode: "live" | "preview";
  positiveCount: number;
  negativeCount: number;
  latestCheckin: DailyCheckin | null;
}

// Voice dictation handled by <VoiceTextarea />.

// Markdown bold rendering removed in favor of plain cleanText().

export function EveningCheckinCard({
  mode,
  positiveCount,
  negativeCount,
  latestCheckin,
}: EveningCheckinCardProps) {
  const router = useRouter();
  const appData = useOptionalAppData();
  const [rawInput, setRawInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    factBullets: string[];
    auditBullets: string[];
    evidenceWin: string | null;
    tomorrowRule: string | null;
  } | null>(() => {
    if (!latestCheckin) return null;
    const fvs = latestCheckin.fact_vs_story;
    const factBullets = fvs?.bullets?.length
      ? fvs.bullets.map(cleanText)
      : [
          fvs?.fact ? `Fact: ${cleanText(fvs.fact)}` : "",
          fvs?.story ? `Story: ${cleanText(fvs.story)}` : "",
        ].filter(Boolean);
    const auditBullets = latestCheckin.conduct_audit
      ? latestCheckin.conduct_audit
          .split("\n")
          .map(cleanText)
          .filter(Boolean)
      : [];
    return {
      factBullets,
      auditBullets,
      evidenceWin: latestCheckin.evidence_win
        ? cleanText(latestCheckin.evidence_win)
        : null,
      tomorrowRule: latestCheckin.tomorrow_anchor
        ? cleanText(latestCheckin.tomorrow_anchor)
        : null,
    };
  });

  const inFlightRef = useRef(false);
  const total = positiveCount + negativeCount;
  const pct = total > 0 ? Math.round((positiveCount / total) * 100) : null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = rawInput.trim();
    if (!trimmed || submitting || inFlightRef.current) return;

    inFlightRef.current = true;
    setSubmitting(true);
    setError(null);

    try {
      if (mode !== "live") {
        setError("Connect Supabase and sign in to run live evening check-ins.");
        return;
      }

      const response = await fetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawInput: trimmed,
          positiveCount,
          negativeCount,
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        fact_vs_story?: string[];
        conduct_audit?: string[];
        evidence_win?: string | null;
        tomorrow_rule?: string | null;
      };

      if (!response.ok) {
        setError(data.error ?? "Could not save check-in.");
        return;
      }

      const cleanFact = (data.fact_vs_story ?? []).map(cleanText);
      const cleanAudit = (data.conduct_audit ?? []).map(cleanText);
      const cleanWin = data.evidence_win ? cleanText(data.evidence_win) : null;
      const cleanRule = data.tomorrow_rule ? cleanText(data.tomorrow_rule) : null;

      setResult({
        factBullets: cleanFact,
        auditBullets: cleanAudit,
        evidenceWin: cleanWin,
        tomorrowRule: cleanRule,
      });
      if (appData) {
        appData.setCheckin({
          id: `temp-${Date.now()}`,
          user_id: appData.userId ?? "local",
          day_number: (latestCheckin?.day_number ?? 0) + 1,
          raw_input: trimmed,
          positive_count: positiveCount,
          negative_count: negativeCount,
          fact_vs_story: { bullets: cleanFact },
          conduct_audit: cleanAudit.join("\n"),
          hooponopono_script: null,
          evidence_win: cleanWin,
          tomorrow_anchor: cleanRule,
          tomorrow_anchor_custom: false,
          created_at: new Date().toISOString(),
        });
        void appData.refresh();
      } else {
        router.refresh();
      }
      setRawInput("");
    } catch {
      setError("Network error while saving check-in.");
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <section className="bento-card p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-indigo">
          <Moon className="h-4 w-4" />
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em]">
            Evening Check-In
          </h2>
        </div>
        <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-semibold text-ink-secondary">
          {pct !== null
            ? `${positiveCount}+ / ${negativeCount}- (${pct}%)`
            : "No checks yet"}
        </span>
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-ink-secondary">
        Share how today went — Unnati will automatically suggest your 1 Focus
        for tomorrow (you can edit it anytime).
      </p>

      <form onSubmit={handleSubmit} className="mt-2.5 space-y-2.5">
        <VoiceTextarea
          rows={3}
          value={rawInput}
          onValueChange={setRawInput}
          placeholder="Speak or write 2–3 lines: what triggered you, and how did you handle it?"
          className="rounded-2xl border border-border-subtle bg-canvas px-4 py-3 leading-relaxed text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
        />

        {error && (
          <p className="rounded-2xl bg-coral-soft px-3.5 py-2.5 text-xs font-medium text-coral">
            {error}
          </p>
        )}

        <motion.button
          type="submit"
          whileTap={{ scale: 0.98 }}
          disabled={submitting || !rawInput.trim()}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-ink px-4 text-sm font-semibold text-canvas transition disabled:opacity-45"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Reflecting...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Save &amp; Set Tomorrow&apos;s Focus
            </>
          )}
        </motion.button>
      </form>

      {result && (
        <div className="mt-4 space-y-2.5 border-t border-border-subtle pt-4">
          {result.factBullets.length > 0 && (
            <div className="rounded-2xl bg-indigo-soft p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo">
                <Define term="Fact vs. Story">Fact vs. Story</Define>
              </p>
              <ul className="privacy-blur mt-1.5 space-y-1 text-xs leading-relaxed text-ink-secondary">
                {result.factBullets.map((line, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo" />
                    <span>{cleanText(line)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.auditBullets.length > 0 && (
            <div className="rounded-2xl bg-canvas border border-border-subtle p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                How You Showed Up
              </p>
              <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-ink-secondary">
                {result.auditBullets.map((line, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber" />
                    <span>{cleanText(line)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.evidenceWin && (
            <div className="flex items-start gap-2.5 rounded-2xl bg-emerald-soft p-3.5">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald">
                  <Define term="Evidence Win">Evidence Win</Define>
                </p>
                <p className="privacy-blur mt-0.5 text-xs font-medium text-ink">
                  {cleanText(result.evidenceWin)}
                </p>
              </div>
            </div>
          )}

          {result.tomorrowRule && (
            <FocusForTomorrowCard
              mode={mode}
              latestCheckin={latestCheckin}
              headingPrefix="Focus for Tomorrow"
              compact
              onSaved={(nextFocus) =>
                setResult((prev) =>
                  prev ? { ...prev, tomorrowRule: nextFocus } : prev,
                )
              }
            />
          )}
        </div>
      )}
    </section>
  );
}
