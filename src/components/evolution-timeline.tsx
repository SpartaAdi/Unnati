import { History } from "lucide-react";
import { cleanText } from "@/lib/clean-text";
import type { ProfileEvolutionEntry } from "@/types/database";

export function EvolutionTimeline({
  entries,
}: {
  entries: ProfileEvolutionEntry[];
}) {
  return (
    <section className="bento-card p-5">
      <div className="mb-3 flex items-center gap-2 text-indigo">
        <History className="h-4 w-4" />
        <h2 className="text-sm font-semibold text-ink">Evolution Timeline</h2>
      </div>

      {entries.length === 0 ? (
        <p className="rounded-2xl bg-canvas px-4 py-4 text-xs text-ink-muted">
          Each approved Weekly Living Calibration saves a new profile version
          here.
        </p>
      ) : (
        <ol className="space-y-3 border-l-2 border-border-subtle pl-4">
          {entries.map((entry) => (
            <li key={entry.id} className="relative">
              <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-indigo ring-4 ring-surface" />
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-ink">v{entry.version}</p>
                <span className="text-[11px] text-ink-muted">
                  {new Intl.DateTimeFormat("en-US", {
                    month: "short",
                    day: "numeric",
                  }).format(new Date(entry.created_at))}
                </span>
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
                {cleanText(entry.summary)}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
