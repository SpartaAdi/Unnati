"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { GLOSSARY, type GlossaryTerm } from "@/lib/glossary";

interface DefineProps {
  term: GlossaryTerm;
  children?: React.ReactNode;
  className?: string;
}

export function Define({ term, children, className = "" }: DefineProps) {
  const entry = GLOSSARY[term];
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (
        !triggerRef.current?.contains(target) &&
        !cardRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };

    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  if (!entry) return <>{children ?? term}</>;

  return (
    <span
      className="relative inline-block"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className={`inline cursor-help border-b border-dotted border-ink-muted/70 text-inherit transition hover:border-indigo hover:text-ink ${className}`}
      >
        {children ?? term}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            ref={cardRef}
            role="tooltip"
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-[360px] rounded-3xl border border-border-subtle bg-surface p-4 text-left shadow-[0_12px_36px_rgba(0,0,0,0.16)] sm:absolute sm:inset-x-auto sm:bottom-full sm:left-1/2 sm:mb-2 sm:w-[270px] sm:-translate-x-1/2"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs font-bold tracking-tight text-ink">
              {entry.title}
            </p>
            <div className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-ink-secondary">
              <p>
                <span className="font-semibold text-ink">Meaning:</span>{" "}
                {entry.meaning}
              </p>
              <p>
                <span className="font-semibold text-ink">Why it matters:</span>{" "}
                {entry.whyItMatters}
              </p>
              <p>
                <span className="font-semibold text-emerald">Example:</span>{" "}
                {entry.example}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </span>
  );
}
