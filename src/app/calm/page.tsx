import { SoloCalmTimer } from "@/components/solo-calm-timer";
import { getDashboardSnapshot } from "@/lib/data/queries";
import { getEffectiveLevel, LEVEL_THRESHOLDS } from "@/lib/unlocks";

export const dynamic = "force-dynamic";

export default async function CalmPage() {
  const { mode, userId, profile } = await getDashboardSnapshot();
  const effectiveLevel = getEffectiveLevel(profile);

  return (
    <SoloCalmTimer
      mode={mode}
      userId={userId}
      unlocked={effectiveLevel >= 3}
      activeDays={profile?.active_days ?? 0}
      requiredDays={LEVEL_THRESHOLDS[3]}
    />
  );
}
