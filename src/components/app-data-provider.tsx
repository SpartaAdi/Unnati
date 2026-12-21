"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  computeEqScore,
  detectMilestone,
  type EqBreakdown,
} from "@/lib/gamification";
import { isOnboardingComplete } from "@/lib/onboarding/constants";
import {
  DEFAULT_REMINDER_SLOTS,
  DEFAULT_TIMEZONE,
} from "@/lib/reminders/schedule";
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
  PushSubscriptionRow,
  ReminderSettings,
  UserProfile,
  UserStats,
  WeeklyReview,
  WinEntry,
} from "@/types/database";

const CACHE_KEY = "unnati_app_data_v1";

export interface UsageSummary {
  totalCalls: number;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
}

interface RawAppState {
  mode: "live" | "preview";
  userId: string | null;
  email: string | null;
  profile: UserProfile | null;
  stats: UserStats | null;
  pulses: PulseLog[];
  checkins: DailyCheckin[];
  reviews: WeeklyReview[];
  wins: WinEntry[];
  sosCount14d: number;
  eqSnapshots: EqSnapshot[];
  morningQuestion: MorningQuestion | null;
  confidenceTransfers: ConfidenceTransfer[];
  evolution: ProfileEvolutionEntry[];
  reminders: ReminderSettings | null;
  pushSubscriptions: PushSubscriptionRow[];
  usageLogs: ApiUsageLog[];
  loaded: boolean;
}

export interface AppDataContextValue extends RawAppState {
  todayPulses: PulseLog[];
  latestCheckin: DailyCheckin | null;
  latestReview: WeeklyReview | null;
  reminderSlots: string[];
  eq: EqBreakdown;
  eqWeeklyDelta: number;
  milestone: { key: string; title: string; subtitle: string } | null;
  usage: UsageSummary;
  refresh: () => Promise<void>;
  clearCache: () => void;
  patchProfile: (patch: Partial<UserProfile>) => void;
  patchStats: (patch: Partial<UserStats>) => void;
  patchReminders: (patch: Partial<ReminderSettings>) => void;
  upsertPushSubscription: (sub: PushSubscriptionRow) => void;
  removePushSubscription: (id: string) => void;
  prependPulse: (pulse: PulseLog) => void;
  patchPulse: (id: string, patch: Partial<PulseLog>) => void;
  prependWin: (win: WinEntry) => void;
  setCheckin: (checkin: DailyCheckin) => void;
  setMorningQuestion: (mq: MorningQuestion) => void;
  prependTransfer: (transfer: ConfidenceTransfer) => void;
}

function summarizeUsage(logs: ApiUsageLog[]): UsageSummary {
  let inputTokens = 0;
  let outputTokens = 0;
  let estimatedCostUsd = 0;

  for (const log of logs) {
    inputTokens += log.input_tokens ?? 0;
    outputTokens += log.output_tokens ?? 0;
    const isDeep =
      log.model.includes("helium") || log.model.includes("hydrogen");
    const inRate = isDeep ? 1.25 : 0.1;
    const outRate = isDeep ? 5.0 : 0.4;
    estimatedCostUsd +=
      ((log.input_tokens ?? 0) / 1_000_000) * inRate +
      ((log.output_tokens ?? 0) / 1_000_000) * outRate;
  }

  return {
    totalCalls: logs.length,
    inputTokens,
    outputTokens,
    estimatedCostUsd,
  };
}

const DEFAULT_REMINDERS_FALLBACK: ReminderSettings = {
  user_id: "preview-user",
  enabled: false,
  timezone: DEFAULT_TIMEZONE,
  slots: [...DEFAULT_REMINDER_SLOTS],
  nag_mode: false,
  nag_interval_mins: 10,
  max_nags: 1,
  push_subscription: null,
  last_sent_key: null,
  updated_at: new Date(0).toISOString(),
};

const PREVIEW_STATE: RawAppState = {
  mode: "preview",
  userId: null,
  email: null,
  profile: SAMPLE_PROFILE,
  stats: SAMPLE_STATS,
  pulses: SAMPLE_PULSES,
  checkins: [SAMPLE_CHECKIN],
  reviews: [SAMPLE_WEEKLY_REVIEW],
  wins: SAMPLE_WINS,
  sosCount14d: 1,
  eqSnapshots: SAMPLE_EQ_SNAPSHOTS,
  morningQuestion: SAMPLE_MORNING_QUESTION,
  confidenceTransfers: SAMPLE_TRANSFERS,
  evolution: SAMPLE_EVOLUTION,
  reminders: DEFAULT_REMINDERS_FALLBACK,
  pushSubscriptions: [],
  usageLogs: SAMPLE_USAGE_LOGS,
  loaded: true,
};

const EMPTY_LIVE_STATE: RawAppState = {
  mode: "live",
  userId: null,
  email: null,
  profile: null,
  stats: null,
  pulses: [],
  checkins: [],
  reviews: [],
  wins: [],
  sosCount14d: 0,
  eqSnapshots: [],
  morningQuestion: null,
  confidenceTransfers: [],
  evolution: [],
  reminders: null,
  pushSubscriptions: [],
  usageLogs: [],
  loaded: false,
};

function readCachedState(): RawAppState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RawAppState;
    if (!parsed || typeof parsed !== "object") return null;
    return { ...EMPTY_LIVE_STATE, ...parsed, loaded: true };
  } catch {
    return null;
  }
}

function writeCachedState(state: RawAppState) {
  if (typeof window === "undefined" || state.mode !== "live" || !state.userId) {
    return;
  }
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearAppDataCache() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(CACHE_KEY);
  } catch {
    // Ignore storage errors
  }
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const configured = isSupabaseConfigured();
  const [state, setState] = useState<RawAppState>(() =>
    configured ? EMPTY_LIVE_STATE : PREVIEW_STATE,
  );
  const fetchingRef = useRef(false);
  const bootedRef = useRef(false);
  const fetchedFreshRef = useRef(false);

  const updateAndCache = useCallback(
    (updater: (prev: RawAppState) => RawAppState) => {
      setState((prev) => {
        const next = updater(prev);
        writeCachedState(next);
        return next;
      });
    },
    [],
  );

  const fetchAll = useCallback(async () => {
    if (!configured || fetchingRef.current) return;
    const supabase = createClient();
    if (!supabase) return;

    fetchingRef.current = true;
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const user = session?.user;
      if (!user) {
        if (!pathname.startsWith("/login")) {
          router.replace("/login");
        }
        return;
      }

      const todayIso = new Date().toISOString().slice(0, 10);
      const fourteenDaysAgoIso = new Date(
        Date.now() - 14 * 24 * 60 * 60 * 1000,
      ).toISOString();
      const thirtyDaysAgoIso = new Date(
        Date.now() - 30 * 24 * 60 * 60 * 1000,
      ).toISOString();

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
        pushSubsRes,
      ] = await Promise.all([
        supabase.from("user_profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("user_stats").select("*").eq("user_id", user.id).maybeSingle(),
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
          .select("id")
          .eq("user_id", user.id)
          .gte("created_at", fourteenDaysAgoIso),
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
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase
          .from("push_subscriptions")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
      ]);

      const nextState: RawAppState = {
        mode: "live",
        userId: user.id,
        email: user.email ?? null,
        profile: profileRes.data ?? null,
        stats: statsRes.data ?? null,
        pulses: pulsesRes.data ?? [],
        checkins: checkinsRes.data ?? [],
        reviews: reviewsRes.data ?? [],
        wins: winsRes.data ?? [],
        sosCount14d: sosRes.data?.length ?? 0,
        eqSnapshots: eqSnapRes.data ?? [],
        morningQuestion: mqRes.data ?? null,
        confidenceTransfers: transfersRes.data ?? [],
        evolution: evolutionRes.data ?? [],
        reminders: remindersRes.data ?? {
          ...DEFAULT_REMINDERS_FALLBACK,
          user_id: user.id,
        },
        pushSubscriptions: pushSubsRes.data ?? [],
        usageLogs: usageRes.data ?? [],
        loaded: true,
      };

      fetchedFreshRef.current = true;
      setState(nextState);
      writeCachedState(nextState);

      // Fire-and-forget once-per-day EQ snapshot persistence (never blocks tab switches).
      const hasTodayEqSnap = nextState.eqSnapshots.some(
        (s) => s.snapshot_date === todayIso,
      );
      if (!hasTodayEqSnap && isOnboardingComplete(nextState.profile)) {
        const fourteenMs = new Date(todayIso).getTime() - 14 * 24 * 60 * 60 * 1000;
        const pulses14 = nextState.pulses.filter(
          (p) => new Date(p.created_at).getTime() >= fourteenMs,
        );
        const checkins14 = nextState.checkins.filter(
          (c) => new Date(c.created_at).getTime() >= fourteenMs,
        );
        const wins14 = nextState.wins.filter(
          (w) => new Date(w.created_at).getTime() >= fourteenMs,
        );
        const eqNow = computeEqScore({
          moodCheckCount14d: pulses14.length,
          checkinDays14d: checkins14.length,
          positiveMoodCount14d: pulses14.filter((p) => p.valence === "positive")
            .length,
          sosResets14d: nextState.sosCount14d,
          streakDays: nextState.stats?.streak_days ?? 0,
          winsCount14d: wins14.length,
        });
        void supabase
          .from("eq_snapshots")
          .upsert(
            {
              user_id: user.id,
              snapshot_date: todayIso,
              score: eqNow.score,
              awareness: eqNow.awareness,
              stability: eqNow.stability,
              self_control: eqNow.selfControl,
              reframing: eqNow.reframing,
            },
            { onConflict: "user_id,snapshot_date" },
          );
      }

      if (!isOnboardingComplete(nextState.profile)) {
        router.replace("/onboarding");
      }
    } finally {
      fetchingRef.current = false;
    }
  }, [configured, pathname, router]);

  useEffect(() => {
    if (!configured || bootedRef.current) return;
    bootedRef.current = true;

    const cached = readCachedState();
    if (cached) {
      queueMicrotask(() => {
        if (!fetchedFreshRef.current) {
          setState(cached);
        }
      });
    }
    void fetchAll();
  }, [configured, fetchAll]);

  const derived = useMemo<AppDataContextValue>(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const fourteenDaysAgoMs = new Date(todayIso).getTime() - 14 * 24 * 60 * 60 * 1000;

    const todayPulses = state.pulses.filter(
      (p) => p.created_at.slice(0, 10) === todayIso,
    );
    const pulses14d = state.pulses.filter(
      (p) => new Date(p.created_at).getTime() >= fourteenDaysAgoMs,
    );
    const checkins14d = state.checkins.filter(
      (c) => new Date(c.created_at).getTime() >= fourteenDaysAgoMs,
    );
    const wins14d = state.wins.filter(
      (w) => new Date(w.created_at).getTime() >= fourteenDaysAgoMs,
    );

    const eq = computeEqScore({
      moodCheckCount14d: pulses14d.length,
      checkinDays14d: checkins14d.length,
      positiveMoodCount14d: pulses14d.filter((p) => p.valence === "positive")
        .length,
      sosResets14d: state.sosCount14d,
      streakDays: state.stats?.streak_days ?? 0,
      winsCount14d: wins14d.length,
    });

    const sevenDaysAgoKey = new Date(
      new Date(todayIso).getTime() - 7 * 24 * 60 * 60 * 1000,
    )
      .toISOString()
      .slice(0, 10);
    const baselineSnap =
      state.eqSnapshots.find((s) => s.snapshot_date <= sevenDaysAgoKey) ??
      state.eqSnapshots[state.eqSnapshots.length - 1];
    const eqWeeklyDelta =
      baselineSnap && baselineSnap.snapshot_date !== todayIso
        ? eq.score - baselineSnap.score
        : state.mode === "preview"
          ? 6
          : 0;

    const milestone =
      state.mode === "live"
        ? detectMilestone({
            eqDelta: eqWeeklyDelta,
            streakDays: state.stats?.streak_days ?? 0,
            lastMilestoneKey: state.stats?.last_milestone_key ?? null,
          })
        : null;

    return {
      ...state,
      todayPulses,
      latestCheckin: state.checkins[0] ?? null,
      latestReview: state.reviews[0] ?? null,
      reminderSlots: state.reminders?.slots ?? [...DEFAULT_REMINDER_SLOTS],
      eq,
      eqWeeklyDelta,
      milestone,
      usage: summarizeUsage(state.usageLogs),
      refresh: fetchAll,
      clearCache: clearAppDataCache,
      patchProfile: (patch) =>
        updateAndCache((prev) =>
          prev.profile ? { ...prev, profile: { ...prev.profile, ...patch } } : prev,
        ),
      patchStats: (patch) =>
        updateAndCache((prev) =>
          prev.stats ? { ...prev, stats: { ...prev.stats, ...patch } } : prev,
        ),
      patchReminders: (patch) =>
        updateAndCache((prev) =>
          prev.reminders
            ? { ...prev, reminders: { ...prev.reminders, ...patch } }
            : prev,
        ),
      upsertPushSubscription: (sub) =>
        updateAndCache((prev) => ({
          ...prev,
          pushSubscriptions: [
            sub,
            ...prev.pushSubscriptions.filter(
              (item) => item.id !== sub.id && item.endpoint !== sub.endpoint,
            ),
          ],
        })),
      removePushSubscription: (id) =>
        updateAndCache((prev) => ({
          ...prev,
          pushSubscriptions: prev.pushSubscriptions.filter(
            (item) => item.id !== id,
          ),
        })),
      prependPulse: (pulse) =>
        updateAndCache((prev) => ({
          ...prev,
          pulses: [pulse, ...prev.pulses.filter((p) => p.id !== pulse.id)],
        })),
      patchPulse: (id, patch) =>
        updateAndCache((prev) => ({
          ...prev,
          pulses: prev.pulses.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        })),
      prependWin: (win) =>
        updateAndCache((prev) => ({
          ...prev,
          wins: [win, ...prev.wins.filter((w) => w.id !== win.id)],
        })),
      setCheckin: (checkin) =>
        updateAndCache((prev) => ({
          ...prev,
          checkins: [
            checkin,
            ...prev.checkins.filter((c) => c.id !== checkin.id),
          ],
        })),
      setMorningQuestion: (mq) =>
        updateAndCache((prev) => ({ ...prev, morningQuestion: mq })),
      prependTransfer: (transfer) =>
        updateAndCache((prev) => ({
          ...prev,
          confidenceTransfers: [
            transfer,
            ...prev.confidenceTransfers.filter((t) => t.id !== transfer.id),
          ],
        })),
    };
  }, [state, fetchAll, updateAndCache]);

  return (
    <AppDataContext.Provider value={derived}>
      {children}
    </AppDataContext.Provider>
  );
}

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error("useAppData must be used inside AppDataProvider");
  }
  return ctx;
}

export function useOptionalAppData() {
  return useContext(AppDataContext);
}
