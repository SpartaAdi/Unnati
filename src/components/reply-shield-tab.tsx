"use client";

import { useRef, useState } from "react";
import { Check, Copy, Loader2, Shield, Sparkles } from "lucide-react";
import { VoiceTextarea } from "@/components/voice-field";
import { cleanText } from "@/lib/clean-text";

export function ReplyShieldTab() {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    hidden_emotion: string;
    calm_rewrite: string;
  } | null>(null);

  const inFlightRef = useRef(false);

  const handleCheck = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!message.trim() || loading || inFlightRef.current) return;

    inFlightRef.current = true;
    setLoading(true);
    setError(null);
    setCopied(false);

    try {
      const response = await fetch("/api/reply-shield", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: message.trim() }),
      });

      const data = (await response.json()) as {
        error?: string;
        hidden_emotion?: string;
        calm_rewrite?: string;
      };

      if (!response.ok) {
        setError(data.error ?? "Could not check message.");
        return;
      }

      setResult({
        hidden_emotion: cleanText(data.hidden_emotion),
        calm_rewrite: cleanText(data.calm_rewrite),
      });
    } catch {
      setError("Network error checking message.");
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.calm_rewrite) return;
    try {
      await navigator.clipboard.writeText(result.calm_rewrite);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in some non-HTTPS views
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center gap-2.5 rounded-2xl bg-indigo-soft px-3.5 py-2.5">
        <Shield className="h-4 w-4 shrink-0 text-indigo" />
        <p className="text-xs font-medium text-ink">
          Paste a tense draft or reply before hitting send.
        </p>
      </div>

      <form onSubmit={handleCheck} className="space-y-3">
        <VoiceTextarea
          rows={3}
          value={message}
          onValueChange={setMessage}
          maxLength={700}
          placeholder="Paste or speak the tense message here..."
          className="privacy-blur rounded-2xl border border-border-subtle bg-canvas px-4 py-3 text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
        />

        {error && (
          <p className="rounded-2xl bg-coral-soft px-3.5 py-2.5 text-xs text-coral">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={!message.trim() || loading}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-ink px-4 text-sm font-semibold text-canvas transition active:scale-[0.99] disabled:opacity-45"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Checking...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Check
            </>
          )}
        </button>
      </form>

      {result && (
        <div className="space-y-2.5 pt-1">
          <div className="rounded-2xl bg-amber-soft p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber">
              Hidden Emotion
            </p>
            <p className="privacy-blur mt-1 text-xs font-medium leading-relaxed text-ink">
              {cleanText(result.hidden_emotion)}
            </p>
          </div>

          <div className="rounded-2xl border border-emerald/25 bg-emerald-soft p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald">
                Calm Rewrite
              </p>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface px-3.5 text-xs font-semibold text-ink transition active:scale-95"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-emerald" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <p className="privacy-blur mt-1.5 text-sm font-medium leading-relaxed text-ink">
              {cleanText(result.calm_rewrite)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
