"use client";

import { useOptionalAppData } from "@/components/app-data-provider";
import { PulseCheckFlow } from "@/components/pulse-check-flow";

export default function PulsePage() {
  const appData = useOptionalAppData();

  return (
    <PulseCheckFlow
      mode="live"
      userId={appData?.userId ?? null}
    />
  );
}
