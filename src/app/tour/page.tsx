import { AppTour } from "@/components/app-tour";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function TourPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next = "/" } = await searchParams;
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";

  if (!isSupabaseConfigured()) {
    return <AppTour mode="preview" redirectTo={safeNext} />;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = supabase ? await supabase.auth.getUser() : { data: { user: null } };

  return (
    <AppTour
      mode={user ? "live" : "preview"}
      profileId={user?.id ?? null}
      redirectTo={safeNext}
    />
  );
}
