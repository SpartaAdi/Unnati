"use client";

import { useState } from "react";
import { Check, Download } from "lucide-react";
import { cleanText } from "@/lib/clean-text";
import type {
  DailyCheckin,
  UserProfile,
  WeeklyReview,
  WinEntry,
} from "@/types/database";

interface ExportJourneyButtonProps {
  profile: UserProfile | null;
  wins: WinEntry[];
  checkins: DailyCheckin[];
  reviews: WeeklyReview[];
}

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function ExportJourneyButton({
  profile,
  wins,
  checkins,
  reviews,
}: ExportJourneyButtonProps) {
  const [done, setDone] = useState(false);

  const handleExport = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);

    // 1. Clean JSON export
    const jsonPayload = JSON.stringify(
      {
        exported_at: new Date().toISOString(),
        profile,
        wins,
        checkins,
        weekly_reviews: reviews,
      },
      null,
      2,
    );
    triggerDownload(
      `unnati-journey-${dateStamp}.json`,
      jsonPayload,
      "application/json",
    );

    // 2. Readable Markdown keepsake
    const lines: string[] = [
      `# Unnati Journey Export (${dateStamp})`,
      "",
      `## Profile v${profile?.version ?? 1} · Sprint ${profile?.sprint_number ?? 1}`,
      `- **Active Pillar:** ${profile?.active_pillar ?? "Unset"}`,
      `- **Strengths:** ${(profile?.strengths ?? []).join(", ") || "—"}`,
      `- **Top 3 Patterns:** ${(profile?.top_patterns ?? []).join(" | ") || "—"}`,
      `- **Root Beliefs:** ${(profile?.root_beliefs ?? []).join(" | ") || "—"}`,
      `- **Blind Spots:** ${(profile?.blind_spots ?? []).join(" | ") || "—"}`,
      "",
      "## Wins Vault",
      ...(wins.length
        ? wins.map((w) => `- ${cleanText(w.situation)} → ${cleanText(w.new_behavior)}`)
        : ["- No wins logged yet."]),
      "",
      "## Evening Check-Ins",
      ...(checkins.length
        ? checkins.map(
            (c) =>
              `- Day ${c.day_number} (${c.created_at.slice(0, 10)}): ${cleanText(c.raw_input)}${c.tomorrow_anchor ? ` | Rule: ${cleanText(c.tomorrow_anchor)}` : ""}`,
          )
        : ["- No check-ins yet."]),
      "",
      "## Weekly Reviews",
      ...(reviews.length
        ? reviews.map(
            (r) =>
              `### Week ${r.week_number} (${Math.round(r.positive_ratio * 100)}% positive)\n${cleanText(r.insights)}`,
          )
        : ["- No weekly reviews yet."]),
    ];

    window.setTimeout(() => {
      triggerDownload(
        `unnati-journey-${dateStamp}.md`,
        lines.join("\n"),
        "text/markdown;charset=utf-8",
      );
      setDone(true);
      window.setTimeout(() => setDone(false), 2400);
    }, 250);
  };

  return (
    <button
      type="button"
      onClick={handleExport}
      className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-border-subtle bg-canvas px-4 text-sm font-semibold text-ink transition active:scale-[0.99]"
    >
      {done ? (
        <>
          <Check className="h-4 w-4 text-emerald" />
          Exported JSON &amp; Markdown
        </>
      ) : (
        <>
          <Download className="h-4 w-4 text-emerald" />
          Export My Journey (JSON + MD)
        </>
      )}
    </button>
  );
}
