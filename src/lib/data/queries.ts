import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  SAMPLE_CHECKIN,
  SAMPLE_MORNING_QUESTION,
  SAMPLE_PROFILE,
  SAMPLE_PULSES,
  SAMPLE_TRANSFERS,
  SAMPLE_USAGE_LOGS,
  SAMPLE_WEEKLY_REVIEW,
  SAMPLE_WINS,
} from "@/lib/data/sample";
import type {
  ApiUsageLog,
  ConfidenceTransfer,
  DailyCheckin,
  MorningQuestion,
  PulseLog,
  UserProfile,
  WeeklyReview,
  WinEntry,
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
  wins: WinEntry[];
  morningQuestion: MorningQuestion | null;
  confidenceTransfers: ConfidenceTransfer[];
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

  const preview: DashboardSnapshot = {
    mode: "preview",
    userId: null,
    email: null,
    profile: SAMPLE_PROFILE,
    pulses: SAMPLE_PULSES,
    todayPulses: SAMPLE_PULSES,
    latestCheckin: SAMPLE_CHECKIN,
    latestReview: SAMPLE_WEEKLY_REVIEW,
    wins: SAMPLE_WINS,
    morningQuestion: SAMPLE_MORNING_QUESTION,
    confidenceTransfers: SAMPLE_TRANSFERS,
    usage: summarizeUsage(SAMPLE_USAGE_LOGS),
  };

  if (!isSupabaseConfigured()) return preview;

  const supabase = await createClient();
  if (!supabase) return preview;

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
      wins: [],
      morningQuestion: null,
      confidenceTransfers: [],
      usage: summarizeUsage([]),
    };
  }

  const [
    profileRes,
    pulsesRes,
    checkinRes,
    reviewRes,
    usageRes,
    winsRes,
    mqRes,
    transfersRes,
  ] = await Promise.all([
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
    supabase
      .from("wins_vault")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("morning_questions")
      .select("*")
      .eq("user_id", user.id)
      .eq("question_date", todayIso)
      .maybeSingle(),
    supabase
      .from("confidence_transfers")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(10),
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
    wins: winsRes.data ?? [],
    morningQuestion: mqRes.data ?? null,
    confidenceTransfers: transfersRes.data ?? [],
    usage: summarizeUsage(usageRes.data ?? []),
  };
}
