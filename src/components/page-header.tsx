"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Eye, EyeOff, Info, X } from "lucide-react";
import { usePrivacy } from "@/components/privacy-provider";

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  mode?: "live" | "preview";
  trailing?: ReactNode;
  infoTitle?: string;
  infoBullets?: string[];
}

export function PageHeader({
  eyebrow,
  title,
  mode,
  trailing,
  infoTitle,
  infoBullets,
}: PageHeaderProps) {
  const [infoOpen, setInfoOpen] = useState(false);
  const { blurred, toggleBlur } = usePrivacy();

  useEffect(() => {
    if (!infoOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setInfoOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [infoOpen]);

  return (
    <>
      <header className="mb-5 flex items-start justify-between gap-3 pt-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              {eyebrow}
            </p>
            {mode === "preview" && (
              <span className="rounded-full bg-amber-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber">
                Preview
              </span>
            )}
          </div>
          <h1 className="mt-1 text-[28px] font-bold leading-tight tracking-tight text-ink">
            {title}
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {trailing}
          <button
            type="button"
            onClick={toggleBlur}
            aria-pressed={blurred}
            aria-label={blurred ? "Disable Peek Shield" : "Enable Peek Shield"}
            title={blurred ? "Show private notes" : "Blur private notes"}
            className={`flex h-11 w-11 items-center justify-center rounded-2xl border transition active:scale-95 ${
              blurred
                ? "border-indigo/30 bg-indigo-soft text-indigo"
                : "border-border-subtle bg-surface text-ink-secondary hover:text-ink"
            }`}
          >
            {blurred ? (
              <EyeOff className="h-[19px] w-[19px]" />
            ) : (
              <Eye className="h-[19px] w-[19px]" />
            )}
          </button>
          {infoBullets && infoBullets.length > 0 && (
            <button
              type="button"
              onClick={() => setInfoOpen(true)}
              aria-label={`What ${title} is for`}
              className="flex h-11 w-11 items-center justify-center rounded-2xl border border-border-subtle bg-surface text-ink-secondary transition hover:text-ink active:scale-95"
            >
              <Info className="h-[19px] w-[19px]" />
            </button>
          )}
        </div>
      </header>

      <AnimatePresence>
        {infoOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setInfoOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label={infoTitle ?? `About ${title}`}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 px-5 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[360px] rounded-[2rem] border border-border-subtle bg-surface p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-indigo">
                  <Info className="h-4 w-4" />
                  <p className="text-xs font-semibold uppercase tracking-[0.12em]">
                    What this page is for
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInfoOpen(false)}
                  aria-label="Close info"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-muted text-ink-secondary transition active:scale-95"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <h2 className="mt-2 text-xl font-bold tracking-tight text-ink">
                {infoTitle ?? title}
              </h2>

              <ul className="mt-4 space-y-2.5">
                {infoBullets?.map((bullet, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-secondary"
                  >
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                className="mt-6 min-h-[48px] w-full rounded-2xl bg-ink px-4 text-sm font-semibold text-canvas transition active:scale-[0.99]"
              >
                Got it
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
