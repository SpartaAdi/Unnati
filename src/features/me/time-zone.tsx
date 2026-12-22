"use client";

import { useId, useMemo, useSyncExternalStore } from "react";
import { FIELD } from "@/components/ui/field";
import { DEFAULT_TIME_ZONE } from "@/lib/day";
import { useSettings } from "@/lib/data-provider";

const never = () => () => {};

export function TimeZone() {
  const id = useId();
  const { timeZone, change } = useSettings();
  // Each browser has its own list, so it can't be part of the page made at build time.
  const ready = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  const zones = useMemo(
    () =>
      ready
        ? [...new Set([DEFAULT_TIME_ZONE, timeZone, ...Intl.supportedValuesOf("timeZone")])].sort()
        : [timeZone],
    [ready, timeZone],
  );
  return (
    <div className="max-w-sm">
      <label htmlFor={id} className="text-xl font-semibold">
        Time zone
      </label>
      <p className="mt-1 text-[15px] text-muted">Decides which day an entry belongs to.</p>
      <select
        id={id}
        value={timeZone}
        onChange={(e) => change({ time_zone: e.target.value })}
        className={FIELD}
      >
        {zones.map((zone) => (
          <option key={zone} value={zone}>
            {zone.replaceAll("_", " ")}
          </option>
        ))}
      </select>
    </div>
  );
}
