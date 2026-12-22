"use client";

import { DEFAULT_TIME_ZONE, dayAndHour } from "@/lib/day";
import { useNow } from "@/lib/use-now";

export function TodayScreen() {
  const now = useNow();
  return (
    <header className="bg-sky px-6 pb-10 pt-[calc(env(safe-area-inset-top)+40px)] lg:px-14 lg:pt-12">
      <h1 className="min-h-[1.25em] text-[34px] font-bold leading-tight lg:text-5xl">
        {now && dayAndHour(now, DEFAULT_TIME_ZONE)}
      </h1>
    </header>
  );
}
