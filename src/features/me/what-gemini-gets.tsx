"use client";

import { digest, digestLines } from "@/lib/coach/digest";
import { useRecords, useSettings } from "@/lib/data-provider";
import { localDate } from "@/lib/day";
import { useNow } from "@/lib/use-now";

/** The same lines the server sends, made by the same code. */
export function WhatGeminiGets() {
  const now = useNow();
  const { timeZone } = useSettings();
  const checks = useRecords("mood_checks");
  const situations = useRecords("situations");
  const sprint = useRecords("sprints").findLast((s) => s.status === "active") ?? null;
  const last = useRecords("daily_cards").findLast((c) => c.do_line)?.do_line;
  if (!now) return null;
  const lines = digestLines(digest({ checks, situations, sprint, date: localDate(now, timeZone) }));
  return (
    <section aria-labelledby="gemini" className="max-w-xl">
      <h2 id="gemini" className="text-xl font-semibold">
        What Gemini gets
      </h2>
      <p className="mt-1 text-muted">Your words never go to Google. When you close the day, it gets only this:</p>
      <ul className="mt-4 rounded-[20px] bg-soft px-5 py-4 leading-relaxed">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className="mt-4 text-muted">{last ? `Its last note: ${last}` : "No note yet."}</p>
    </section>
  );
}
