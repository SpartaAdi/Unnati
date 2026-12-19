import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isOnboardingComplete } from "@/lib/onboarding/constants";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data: profile } = await supabase
          .from("user_profiles")
          .select("id, active_pillar, strengths, onboarding_completed_at")
          .eq("id", user.id)
          .maybeSingle();

        if (
          !isOnboardingComplete(
            profile as Parameters<typeof isOnboardingComplete>[0],
          )
        ) {
          redirect("/onboarding");
        }
      }
    }
  }

  return <AppShell>{children}</AppShell>;
}
