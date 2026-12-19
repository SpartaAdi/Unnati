import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { LevelUnlockModal } from "@/components/level-unlock-modal";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isOnboardingComplete } from "@/lib/onboarding/constants";
import { getEffectiveLevel, type UnlockLevel } from "@/lib/unlocks";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  let effectiveLevel: UnlockLevel = 1;
  let activeDays = 0;
  let celebratedLevel = 1;
  let profileId: string | null = null;
  let mode: "live" | "preview" = "preview";

  if (isSupabaseConfigured()) {
    mode = "live";
    const supabase = await createClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data: profile } = await supabase
          .from("user_profiles")
          .select(
            "id, active_pillar, strengths, onboarding_completed_at, active_days, unlocked_level, unlock_all_override, celebrated_level",
          )
          .eq("id", user.id)
          .maybeSingle();

        if (
          !isOnboardingComplete(
            profile as Parameters<typeof isOnboardingComplete>[0],
          )
        ) {
          redirect("/onboarding");
        }

        profileId = profile?.id ?? user.id;
        activeDays = profile?.active_days ?? 0;
        celebratedLevel = profile?.celebrated_level ?? 1;
        effectiveLevel = getEffectiveLevel(profile);
      }
    }
  }

  return (
    <AppShell
      userId={profileId}
      effectiveLevel={effectiveLevel}
      activeDays={activeDays}
    >
      {children}
      {profileId && (
        <LevelUnlockModal
          profileId={profileId}
          mode={mode}
          newLevel={effectiveLevel}
          celebratedLevel={celebratedLevel}
        />
      )}
    </AppShell>
  );
}
