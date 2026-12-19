import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  computeEqScore,
  detectMilestone,
  type EqBreakdown,
} from "@/lib/gamification";
import {
  SAMPLE_CHECKIN,
  SAMPLE_EQ_SNAPSHOTS,
  SAMPLE_EVOLUTION,
  SAMPLE_MORNING_QUESTION,
  SAMPLE_PROFILE,
  SAMPLE_PULSES,
  SAMPLE_STATS,
  SAMPLE_TRANSFERS,
  SAMPLE_USAGE_LOGS,
  SAMPLE_WEEKLY_REVIEW,
  SAMPLE_WINS,
} from "@/lib/data/sample";
import type {
  ApiUsageLog,
  ConfidenceTransfer,
  DailyCheckin,
  EqSnapshot,
  MorningQuestion,
  ProfileEvolutionEntry,
  PulseLog,
  UserProfile,
  UserStats,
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
  stats: UserStats | null;
  eq: EqBreakdown;
  eqWeeklyDelta: number;
  eqSnapshots: EqSnapshot[];
  milestone: { key: string; title: string; subtitle: string } | null;
  pulses: PulseLog[];
  todayPulses: PulseLog[];
  latestCheckin: DailyCheckin | null;
  checkins: DailyCheckin[];
  latestReview: WeeklyReview | null;
  reviews: WeeklyReview[];
  wins: WinEntry[];
  morningQuestion: MorningQuestion | null;
  confidenceTransfers: ConfidenceTransfer[];
  evolution: ProfileEvolutionEntry[];
  reminderSlots: string[];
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

const ZERO_EQ: EqBreakdown = {
  score: 0,
  awareness: 0,
  stability: 0,
  selfControl: 0,
  reframing: 0,
};

export async function getDashboardSnapshot(): Promise<DashboardSnapshot> {
  const todayIso = new Date().toISOString().slice(0, 10);
  const fourteenDaysAgoMs = Date.now() - 14 * 24 * 60 * 60 * 1000;
  const thirtyDaysAgoIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const preview: DashboardSnapshot = {
    mode: "preview",
    userId: null,
    email: null,
    profile: SAMPLE_PROFILE,
    stats: SAMPLE_STATS,
    eq: {
      score: 62,
      awareness: 15,
      stability: 18,
      selfControl: 14,
      reframing: 15,
    },
    eqWeeklyDelta: 6,
    eqSnapshots: SAMPLE_EQ_SNAPSHOTS,
    milestone: null,
    pulses: SAMPLE_PULSES,
    todayPulses: SAMPLE_PULSES,
    latestCheckin: SAMPLE_CHECKIN,
    checkins: [SAMPLE_CHECKIN],
    latestReview: SAMPLE_WEEKLY_REVIEW,
    reviews: [SAMPLE_WEEKLY_REVIEW],
    wins: SAMPLE_WINS,
    morningQuestion: SAMPLE_MORNING_QUESTION,
    confidenceTransfers: SAMPLE_TRANSFERS,
    evolution: SAMPLE_EVOLUTION,
    reminderSlots: ["09:00", "12:00", "15:00", "18:00", "21:00"],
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
      stats: null,
      eq: ZERO_EQ,
      eqWeeklyDelta: 0,
      eqSnapshots: [],
      milestone: null,
      pulses: [],
      todayPulses: [],
      latestCheckin: null,
      checkins: [],
      latestReview: null,
      reviews: [],
      wins: [],
      morningQuestion: null,
      confidenceTransfers: [],
      evolution: [],
      reminderSlots: ["09:00", "12:00", "15:00", "18:00", "21:00"],
      usage: summarizeUsage([]),
    };
  }

  const [
    profileRes,
    statsRes,
    pulsesRes,
    checkinsRes,
    reviewsRes,
    usageRes,
    winsRes,
    sosRes,
    eqSnapRes,
    mqRes,
    transfersRes,
    evolutionRes,
    remindersRes,
  ] = await Promise.all([
    supabase
      .from("user_profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("user_stats")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("pulse_logs")
      .select("*")
      .eq("user_id", user.id)
      .gte("created_at", thirtyDaysAgoIso)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("daily_checkins")
      .select("*")
      .eq("user_id", user.id)
      .order("day_number", { ascending: false })
      .limit(14),
    supabase
      .from("weekly_reviews")
      .select("*")
      .eq("user_id", user.id)
      .order("week_number", { ascending: false })
      .limit(10),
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
      .limit(30),
    supabase
      .from("sos_reset_logs")
      .select("id, created_at")
      .eq("user_id", user.id)
      .gte("created_at", new Date(fourteenDaysAgoMs).toISOString()),
    supabase
      .from("eq_snapshots")
      .select("*")
      .eq("user_id", user.id)
      .order("snapshot_date", { ascending: false })
      .limit(30),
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
    supabase
      .from("profile_evolution")
      .select("*")
      .eq("user_id", user.id)
      .order("version", { ascending: false })
      .limit(15),
    supabase
      .from("reminder_settings")
      .select("slots")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  const pulses = pulsesRes.data ?? [];
  const checkins = checkinsRes.data ?? [];
  const wins = winsRes.data ?? [];
  const reviews = reviewsRes.data ?? [];
  const eqSnapshots = eqSnapRes.data ?? [];
  const stats = statsRes.data ?? null;

  const pulses14d = pulses.filter(
    (p) => new Date(p.created_at).getTime() >= fourteenDaysAgoMs,
  );
  const checkins14d = checkins.filter(
    (c) => new Date(c.created_at).getTime() >= fourteenDaysAgoMs,
  );
  const wins14d = wins.filter(
    (w) => new Date(w.created_at).getTime() >= fourteenDaysAgoMs,
  );

  const eq = computeEqScore({
    moodCheckCount14d: pulses14d.length,
    checkinDays14d: checkins14d.length,
    positiveMoodCount14d: pulses14d.filter((p) => p.valence === "positive").length,
    sosResets14d: sosRes.data?.length ?? 0,
    streakDays: stats?.streak_days ?? 0,
    winsCount14d: wins14d.length,
  });

  // Compute weekly delta vs oldest snapshot in last 7 days (or previous snapshot)
  const sevenDaysAgoKey = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const baselineSnap =
    eqSnapshots.find((s) => s.snapshot_date <= sevenDaysAgoKey) ??
    eqSnapshots[eqSnapshots.length - 1];
  const eqWeeklyDelta =
    baselineSnap && baselineSnap.snapshot_date !== todayIso
      ? eq.score - baselineSnap.score
      : 0;

  // Keep today's EQ snapshot up to date locally (zero AI calls)
  await supabase.from("eq_snapshots").upsert(
    {
      user_id: user.id,
      snapshot_date: todayIso,
      score: eq.score,
      awareness: eq.awareness,
      stability: eq.stability,
      self_control: eq.selfControl,
      reframing: eq.reframing,
    },
    { onConflict: "user_id,snapshot_date" },
  );

  const milestone = detectMilestone({
    eqDelta: eqWeeklyDelta,
    streakDays: stats?.streak_days ?? 0,
    lastMilestoneKey: stats?.last_milestone_key ?? null,
  });

  const todayPulses = pulses.filter(
    (pulse) => pulse.created_at.slice(0, 10) === todayIso,
  );

  return {
    mode: "live",
    userId: user.id,
    email: user.email ?? null,
    profile: profileRes.data ?? null,
    stats,
    eq,
    eqWeeklyDelta,
    eqSnapshots,
    milestone,
    pulses,
    todayPulses,
    latestCheckin: checkins[0] ?? null,
    checkins,
    latestReview: reviews[0] ?? null,
    reviews,
    wins,
    morningQuestion: mqRes.data ?? null,
    confidenceTransfers: transfersRes.data ?? [],
    evolution: evolutionRes.data ?? [],
    reminderSlots: remindersRes.data?.slots ?? [
      "09:00",
      "12:00",
      "15:00",
      "18:00",
      "21:00",
    ],
    usage: summarizeUsage(usageRes.data ?? []),
  };
}
