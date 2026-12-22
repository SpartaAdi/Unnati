"use client";

import { Skyline } from "@/components/skyline";
import { DEFAULT_TIME_ZONE, dayAndHour } from "@/lib/day";
import { useNow } from "@/lib/use-now";

export function TodayScreen() {
  const now = useNow();
  return (
    <Skyline days={[]}>
      <h1 className="min-h-[1.25em] px-6 pt-[calc(env(safe-area-inset-top)+40px)] text-[34px] font-bold leading-tight lg:px-14 lg:pt-12 lg:text-5xl">
        {now && dayAndHour(now, DEFAULT_TIME_ZONE)}
      </h1>
    </Skyline>
  );
}
