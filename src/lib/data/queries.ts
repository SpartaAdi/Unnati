import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  SAMPLE_CHECKIN,
  SAMPLE_PROFILE,
  SAMPLE_PULSES,
  SAMPLE_USAGE_LOGS,
  SAMPLE_WEEKLY_REVIEW,
} from "@/lib/data/sample";
import type {
  ApiUsageLog,
  DailyCheckin,
  PulseLog,
  UserProfile,
  WeeklyReview,
} from "@/types/database";

export interface UsageSummary {
  totalCalls: number;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  recentLogs: ApiUsageLog[];
}

export interface DashboardSnapshot {
  mode: "live" | "preview";
  userId: string | null;
  email: string | null;
  profile: UserProfile | null;
  pulses: PulseLog[];
  todayPulses: PulseLog[];
  latestCheckin: DailyCheckin | null;
  latestReview: WeeklyReview | null;
  usage: UsageSummary;
}

function summarizeUsage(logs: ApiUsageLog[]): UsageSummary {
  let inputTokens = 0;
  let outputTokens = 0;
  let estimatedCostUsd = 0;

  for (const log of logs) {
    inputTokens += log.input_tokens ?? 0;
    outputTokens += log.output_tokens ?? 0;
    const isWeekly = log.model.includes("hydrogen");
    // Conservative blended estimate per 1M tokens for spend awareness
    const inRate = isWeekly ? 1.25 : 0.1;
    const outRate = isWeekly ? 5.0 : 0.4;
    estimatedCostUsd +=
      ((log.input_tokens ?? 0) / 1_000_000) * inRate +
      ((log.output_tokens ?? 0) / 1_000_000) * outRate;
  }

  return {
    totalCalls: logs.length,
    inputTokens,
    outputTokens,
    estimatedCostUsd,
    recentLogs: logs.slice(0, 5),
  };
}

export async function getDashboardSnapshot(): Promise<DashboardSnapshot> {
  const todayIso = new Date().toISOString().slice(0, 10);

  if (!isSupabaseConfigured()) {
    return {
      mode: "preview",
      userId: null,
      email: null,
      profile: SAMPLE_PROFILE,
      pulses: SAMPLE_PULSES,
      todayPulses: SAMPLE_PULSES,
      latestCheckin: SAMPLE_CHECKIN,
      latestReview: SAMPLE_WEEKLY_REVIEW,
      usage: summarizeUsage(SAMPLE_USAGE_LOGS),
    };
  }

  const supabase = await createClient();
  if (!supabase) {
    return {
      mode: "preview",
      userId: null,
      email: null,
      profile: SAMPLE_PROFILE,
      pulses: SAMPLE_PULSES,
      todayPulses: SAMPLE_PULSES,
      latestCheckin: SAMPLE_CHECKIN,
      latestReview: SAMPLE_WEEKLY_REVIEW,
      usage: summarizeUsage(SAMPLE_USAGE_LOGS),
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      mode: "live",
      userId: null,
      email: null,
      profile: null,
      pulses: [],
      todayPulses: [],
      latestCheckin: null,
      latestReview: null,
      usage: summarizeUsage([]),
    };
  }

  const [profileRes, pulsesRes, checkinRes, reviewRes, usageRes] =
    await Promise.all([
      supabase
        .from("user_profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("pulse_logs")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(30),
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
      supabase
        .from("api_usage_logs")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(200),
    ]);

  const pulses = pulsesRes.data ?? [];
  const todayPulses = pulses.filter(
    (pulse) => pulse.created_at.slice(0, 10) === todayIso,
  );

  return {
    mode: "live",
    userId: user.id,
    email: user.email ?? null,
    profile: profileRes.data ?? null,
    pulses,
    todayPulses,
    latestCheckin: checkinRes.data ?? null,
    latestReview: reviewRes.data ?? null,
    usage: summarizeUsage(usageRes.data ?? []),
  };
}
