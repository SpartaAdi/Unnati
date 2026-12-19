import { PulseCheckFlow } from "@/components/pulse-check-flow";
import { getDashboardSnapshot } from "@/lib/data/queries";

export const dynamic = "force-dynamic";

export default async function PulsePage() {
  const { mode, userId, profile } = await getDashboardSnapshot();

  return (
    <PulseCheckFlow
      mode={mode}
      userId={userId}
      currentXp={profile?.xp ?? 0}
    />
  );
}
