import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  SAMPLE_CHECKIN,
  SAMPLE_PROFILE,
  SAMPLE_PULSES,
  SAMPLE_WEEKLY_REVIEW,
} from "@/lib/data/sample";
import type {
  DailyCheckin,
  PulseLog,
  UserProfile,
  WeeklyReview,
} from "@/types/database";

export interface DashboardSnapshot {
  mode: "live" | "preview";
  email: string | null;
  profile: UserProfile | null;
  pulses: PulseLog[];
  latestCheckin: DailyCheckin | null;
  latestReview: WeeklyReview | null;
}

export async function getDashboardSnapshot(): Promise<DashboardSnapshot> {
  if (!isSupabaseConfigured()) {
    return {
      mode: "preview",
      email: null,
      profile: SAMPLE_PROFILE,
      pulses: SAMPLE_PULSES,
      latestCheckin: SAMPLE_CHECKIN,
      latestReview: SAMPLE_WEEKLY_REVIEW,
    };
  }

  const supabase = await createClient();
  if (!supabase) {
    return {
      mode: "preview",
      email: null,
      profile: SAMPLE_PROFILE,
      pulses: SAMPLE_PULSES,
      latestCheckin: SAMPLE_CHECKIN,
      latestReview: SAMPLE_WEEKLY_REVIEW,
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      mode: "live",
      email: null,
      profile: null,
      pulses: [],
      latestCheckin: null,
      latestReview: null,
    };
  }

  const [profileRes, pulsesRes, checkinRes, reviewRes] = await Promise.all([
    supabase.from("user_profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("pulse_logs")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("daily_checkins")
      .select("*")
      .eq("user_id", user.id)
      .order("day_number", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("weekly_reviews")
      .select("*")
      .eq("user_id", user.id)
      .order("week_number", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  return {
    mode: "live",
    email: user.email ?? null,
    profile: profileRes.data ?? null,
    pulses: pulsesRes.data ?? [],
    latestCheckin: checkinRes.data ?? null,
    latestReview: reviewRes.data ?? null,
  };
}
