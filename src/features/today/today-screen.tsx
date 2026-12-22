"use client";

import { Skyline } from "@/components/skyline";
import { GoodThingList } from "@/features/good-thing/good-thing-list";
import { useSettings } from "@/lib/data-provider";
import { dayAndHour, localDate } from "@/lib/day";
import { useNow } from "@/lib/use-now";

export function TodayScreen() {
  const now = useNow();
  const { timeZone } = useSettings();
  return (
    <>
      <Skyline days={[]}>
        <h1 className="min-h-[1.25em] px-6 pt-[calc(env(safe-area-inset-top)+40px)] text-[34px] font-bold leading-tight lg:px-14 lg:pt-12 lg:text-5xl">
          {now && dayAndHour(now, timeZone)}
        </h1>
      </Skyline>
      <div className="max-w-3xl px-6 pt-6 lg:px-14">{now && <GoodThingList date={localDate(now, timeZone)} />}</div>
    </>
  );
}
