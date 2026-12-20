"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { HelpCircle, Loader2, Mic, MicOff, Send, Sparkles, X } from "lucide-react";
import { cleanText } from "@/lib/clean-text";
import { matchLocalHelpAnswer } from "@/lib/glossary";

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      [index: number]: { transcript: string };
    };
    length: number;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface AskUnnatiSheetProps {
  open: boolean;
  onClose: () => void;
  pageTitle: string;
}

const STARTERS = [
  "What is this page for?",
  "What is Mood Check?",
  "How do I handle a trigger?",
] as const;

export function AskUnnatiSheet({
  open,
  onClose,
  pageTitle,
}: AskUnnatiSheetProps) {
  const [question, setQuestion] = useState("");
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answer, setAnswer] = useState<{
    question: string;
    bullets: string[];
    source: "local" | "ai";
  } | null>(null);

  const inFlightRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const toggleMic = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition ?? win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setError("Voice input isn't supported in this browser — type instead.");
      return;
    }

    setError(null);
    const rec = new SpeechRec();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.continuous = false;

    rec.onresult = (event) => {
      let spoken = "";
      for (let i = 0; i < event.results.length; i += 1) {
        spoken += event.results[i][0].transcript + " ";
      }
      setQuestion((prev) => `${prev} ${spoken.trim()}`.trim());
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);

    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const submitQuestion = async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed || loading || inFlightRef.current) return;

    setError(null);

    // Zero-AI instant answer for glossary & page help questions
    const localBullets = matchLocalHelpAnswer(trimmed, pageTitle);
    if (localBullets) {
      setAnswer({
        question: trimmed,
        bullets: localBullets.map(cleanText),
        source: "local",
      });
      setQuestion("");
      return;
    }

    inFlightRef.current = true;
    setLoading(true);
    try {
      const response = await fetch("/api/ask-unnati", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed, pageTitle }),
      });
      const data = (await response.json()) as {
        error?: string;
        bullets?: string[];
        source?: "local" | "ai";
      };
      if (!response.ok) {
        setError(data.error ?? "Could not answer right now.");
        return;
      }
      setAnswer({
        question: trimmed,
        bullets: (data.bullets ?? []).map(cleanText),
        source: data.source ?? "ai",
      });
      setQuestion("");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Ask Unnati"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 backdrop-blur-[2px]"
        >
          <motion.div
            initial={{ y: 56, opacity: 0.9 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 56, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] space-y-4 rounded-t-[2rem] border border-border-subtle bg-surface px-5 pt-3 pb-7 shadow-[0_-12px_40px_rgba(0,0,0,0.16)] safe-pb"
          >
            <div className="mx-auto h-1.5 w-11 rounded-full bg-border-strong" />

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-indigo">
                <HelpCircle className="h-4 w-4" />
                <h2 className="text-base font-bold tracking-tight text-ink">
                  Ask Unnati
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Ask Unnati"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-ink-secondary transition active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {STARTERS.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => void submitQuestion(starter)}
                  className="min-h-[40px] rounded-full border border-border-subtle bg-canvas px-3.5 text-xs font-medium text-ink-secondary transition hover:text-ink active:scale-95"
                >
                  {starter}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submitQuestion(question);
              }}
              className="flex items-end gap-2 rounded-2xl border border-border-subtle bg-canvas p-2"
            >
              <textarea
                rows={2}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void submitQuestion(question);
                  }
                }}
                placeholder="Ask anything about this screen or a trigger..."
                className="max-h-28 flex-1 resize-none bg-transparent px-2 py-1.5 text-base leading-snug text-ink placeholder:text-ink-muted focus:outline-none"
              />
              <button
                type="button"
                onClick={toggleMic}
                aria-label={listening ? "Stop voice input" : "Start voice input"}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition active:scale-95 ${
                  listening
                    ? "animate-pulse bg-coral text-white"
                    : "border border-border-subtle bg-surface text-ink-secondary"
                }`}
              >
                {listening ? (
                  <MicOff className="h-4 w-4" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </button>
              <button
                type="submit"
                disabled={!question.trim() || loading}
                aria-label="Send question"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink text-canvas transition active:scale-95 disabled:opacity-45"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </form>

            {error && (
              <p className="rounded-2xl bg-coral-soft px-3.5 py-2.5 text-xs font-medium text-coral">
                {error}
              </p>
            )}

            {answer && (
              <div className="space-y-2 rounded-2xl border border-indigo/20 bg-indigo-soft p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-semibold text-ink">
                    {answer.question}
                  </p>
                  <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-indigo">
                    {answer.source === "local" ? "Instant Guide" : "Unnati"}
                  </span>
                </div>
                <ul className="space-y-1.5">
                  {answer.bullets.map((bullet, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs leading-relaxed text-ink-secondary"
                    >
                      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo" />
                      <span className="text-ink">{cleanText(bullet)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
