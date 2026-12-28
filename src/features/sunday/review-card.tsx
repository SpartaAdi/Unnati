"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useTalk } from "@/features/talk/talk-provider";
import { aside } from "@/features/write/views";
import { useSettings } from "@/lib/data-provider";
import { eveningDate, type LocalDate, localDate, localMinutes } from "@/lib/day";
import { EVENING_SLOT } from "@/lib/reminders/slots";
import { useReview } from "./use-review";

const TONIGHT = "unnati:review-tonight";
const saved = (): string | null => {
  try {
    return localStorage.getItem(TONIGHT);
  } catch {
    return null;
  }
};

/** The review that waits, or null. "Tonight" puts it away until his evening time, on this device. */
export function useReviewCard(now: Date): { sunday: LocalDate; begun: boolean; tonight: (() => void) | null } | null {
  const review = useReview();
  const { timeZone, times } = useSettings();
  const [later, setLater] = useState(saved);
  const day = eveningDate(now, timeZone);
  // After midnight it is still that evening.
  const isEvening = localDate(now, timeZone) !== day || localMinutes(now, timeZone) >= times[EVENING_SLOT];
  if (!review || (!isEvening && later === day)) return null;
  const tonight = () => {
    setLater(day);
    try {
      localStorage.setItem(TONIGHT, day);
    } catch {
      // No storage: it is back after a reload.
    }
  };
  return { ...review, tonight: isEvening ? null : tonight };
}

export function ReviewCard({ begun, tonight, onCloseDay }: { begun: boolean; tonight: (() => void) | null; onCloseDay: (() => void) | null }) {
  const { review } = useTalk();
  return (
    <section aria-labelledby="review-card" className="rounded-[28px] border border-ink/10 p-6">
      <h2 id="review-card" className="text-2xl font-semibold leading-tight">
        Look back on your week
      </h2>
      <p className="mt-2 text-muted">About ten minutes: what worked, what didn&apos;t, and one thing for next week.</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button onClick={review}>{begun ? "Go on" : "Start"}</Button>
        {tonight && (
          <Button variant="quiet" onClick={tonight}>
            Tonight
          </Button>
        )}
      </div>
      {onCloseDay && (
        <button type="button" onClick={onCloseDay} className={`mt-3 ${aside}`}>
          Just close the day
        </button>
      )}
    </section>
  );
}
