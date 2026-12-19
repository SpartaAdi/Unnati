import { redirect } from "next/navigation";
import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isOnboardingComplete } from "@/lib/onboarding/constants";

export const dynamic = "force-dynamic";

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ retake?: string }>;
}) {
  const { retake } = await searchParams;
  const isRetake = retake === "1";

  if (!isSupabaseConfigured()) {
    return <OnboardingFlow isRetake={isRetake} />;
  }

  const supabase = await createClient();
  if (!supabase) {
    redirect("/login");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/onboarding");
  }

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (isOnboardingComplete(profile) && !isRetake) {
    redirect("/me");
  }

  return (
    <OnboardingFlow
      initialScores={profile?.hrcm_scores}
      initialChips={profile?.friction_chips}
      initialContext={profile?.sprint_context ?? ""}
      isRetake={isRetake}
    />
  );
}
