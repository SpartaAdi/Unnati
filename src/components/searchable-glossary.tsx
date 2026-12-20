"use client";

import { useMemo, useState } from "react";
import { BookOpen, Search } from "lucide-react";
import { GLOSSARY } from "@/lib/glossary";

const ENTRIES = Object.entries(GLOSSARY).filter(
  ([, entry], index, arr) =>
    arr.findIndex(([, other]) => other.title === entry.title) === index,
);

export function SearchableGlossary() {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ENTRIES;
    return ENTRIES.filter(([key, entry]) => {
      return (
        key.toLowerCase().includes(q) ||
        entry.title.toLowerCase().includes(q) ||
        entry.meaning.toLowerCase().includes(q) ||
        entry.whyItMatters.toLowerCase().includes(q) ||
        entry.example.toLowerCase().includes(q)
      );
    });
  }, [query]);

  return (
    <section id="glossary" className="bento-card space-y-3 p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-emerald">
          <BookOpen className="h-4 w-4" />
          <h2 className="text-sm font-semibold text-ink">Plain-English Glossary</h2>
        </div>
        <span className="text-[11px] font-medium text-ink-muted">
          {filtered.length} terms
        </span>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search concepts (e.g., Trigger, Fact vs. Story)..."
          className="min-h-[44px] w-full rounded-2xl border border-border-subtle bg-canvas pl-10 pr-4 text-base text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
        />
      </div>

      {filtered.length === 0 ? (
        <p className="py-4 text-center text-xs text-ink-muted">
          No matching glossary term.
        </p>
      ) : (
        <div className="max-h-80 space-y-2.5 overflow-y-auto pr-0.5">
          {filtered.map(([key, entry]) => (
            <div
              key={key}
              className="rounded-2xl border border-border-subtle bg-canvas p-3.5"
            >
              <p className="text-xs font-bold text-ink">{entry.title}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">
                <span className="font-semibold text-ink">Meaning:</span>{" "}
                {entry.meaning}
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-ink-secondary">
                <span className="font-semibold text-ink">Why:</span>{" "}
                {entry.whyItMatters}
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-emerald">
                <span className="font-semibold">Example:</span> {entry.example}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
