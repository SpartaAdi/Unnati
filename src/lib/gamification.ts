import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, PulseLog } from "@/types/database";
import { recordActiveDay } from "@/lib/unlocks";

export type XpAction =
  | "mood_check"
  | "morning_read"
  | "solo_calm"
  | "evening_checkin"
  | "sos_reset"
  | "win_logged";

export const XP_REWARDS: Record<XpAction, number> = {
  mood_check: 10,
  morning_read: 15,
  solo_calm: 15,
  evening_checkin: 25,
  sos_reset: 40,
  win_logged: 50,
};

export interface LevelInfo {
  level: number;
  name: string;
  minXp: number;
  nextXp: number | null;
  progressPct: number;
}

export const LEVEL_LADDER = [
  { level: 1, name: "Observer", minXp: 0 },
  { level: 2, name: "Aware", minXp: 150 },
  { level: 3, name: "Grounded", minXp: 400 },
  { level: 4, name: "Composed", minXp: 800 },
  { level: 5, name: "Master", minXp: 1400 },
] as const;

export function getLevelInfo(xp: number): LevelInfo {
  const safeXp = Math.max(0, Math.round(xp || 0));
  let current: (typeof LEVEL_LADDER)[number] = LEVEL_LADDER[0];
  for (const tier of LEVEL_LADDER) {
    if (safeXp >= tier.minXp) {
      current = tier;
    }
  }
  const nextTier = LEVEL_LADDER.find((t) => t.level === current.level + 1) ?? null;
  const progressPct = nextTier
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(((safeXp - current.minXp) / (nextTier.minXp - current.minXp)) * 100),
        ),
      )
    : 100;

  return {
    level: current.level,
    name: current.name,
    minXp: current.minXp,
    nextXp: nextTier?.minXp ?? null,
    progressPct,
  };
}

export interface EqBreakdown {
  score: number; // 0..100
  awareness: number; // 0..25
  stability: number; // 0..25
  selfControl: number; // 0..25
  reframing: number; // 0..25
}

/**
 * Deterministic rolling 14-day EQ index (0–100) across 4 equal 25-point pillars.
 */
export function computeEqScore(input: {
  moodCheckCount14d: number;
  checkinDays14d: number;
  positiveMoodCount14d: number;
  sosResets14d: number;
  streakDays: number;
  winsCount14d: number;
}): EqBreakdown {
  const moodTotal = Math.max(0, input.moodCheckCount14d);
  const checkins = Math.max(0, input.checkinDays14d);
  const positives = Math.max(0, Math.min(moodTotal, input.positiveMoodCount14d));
  const sos = Math.max(0, input.sosResets14d);
  const streak = Math.max(0, input.streakDays);
  const wins = Math.max(0, input.winsCount14d);

  // 1. Awareness (25 pts): Mood Check cadence (target 28 in 14d) + Check-ins (target 10 in 14d)
  const awareness = Math.round(
    Math.min(12.5, (moodTotal / 28) * 12.5) +
      Math.min(12.5, (checkins / 10) * 12.5),
  );

  // 2. Stability (25 pts): Positive mood ratio — target 80%+ equals full 25 pts
  const stability =
    moodTotal > 0
      ? Math.round(Math.min(25, (positives / moodTotal / 0.8) * 25))
      : 0;

  // 3. Self-Control (25 pts): SOS Resets used (target 3 in 14d) + streak days (target 10)
  const selfControl = Math.round(
    Math.min(12.5, (sos / 3) * 12.5) +
      Math.min(12.5, (streak / 10) * 12.5),
  );

  // 4. Reframing (25 pts): Wins Vault entries (target 5 in 14d) + check-in reflections (target 7)
  const reframing = Math.round(
    Math.min(12.5, (wins / 5) * 12.5) +
      Math.min(12.5, (checkins / 7) * 12.5),
  );

  const clamped = (n: number) => Math.max(0, Math.min(25, n));
  const a = clamped(awareness);
  const st = clamped(stability);
  const sc = clamped(selfControl);
  const r = clamped(reframing);

  return {
    score: a + st + sc + r,
    awareness: a,
    stability: st,
    selfControl: sc,
    reframing: r,
  };
}

export const STREAK_MILESTONES = [3, 7, 14, 30] as const;

export function detectMilestone(params: {
  eqDelta: number;
  streakDays: number;
  lastMilestoneKey: string | null;
}): { key: string; title: string; subtitle: string } | null {
  const { eqDelta, streakDays, lastMilestoneKey } = params;

  if (STREAK_MILESTONES.includes(streakDays as (typeof STREAK_MILESTONES)[number])) {
    const key = `streak-${streakDays}`;
    if (lastMilestoneKey !== key) {
      return {
        key,
        title: `${streakDays}-Day Steady Streak`,
        subtitle: "Consistency is quietly rewiring your baseline.",
      };
    }
  }

  if (eqDelta >= 3) {
    const bucket = Math.floor(eqDelta);
    const key = `eq-up-${bucket}-${new Date().toISOString().slice(0, 10)}`;
    if (lastMilestoneKey !== key) {
      return {
        key,
        title: `EQ rose +${bucket} pts this week`,
        subtitle: "Your calm reps are showing up in real numbers.",
      };
    }
  }

  return null;
}

export interface DailyRatioPoint {
  dateKey: string;
  label: string;
  ratio: number; // 0..100
  count: number;
}

/**
 * Build a 30-day positive mood ratio series (only days with logs carry points,
 * keeping lines honest and smooth).
 */
export function build30DayRatioSeries(pulses: PulseLog[], now = new Date()): DailyRatioPoint[] {
  const buckets = new Map<string, { pos: number; total: number }>();

  for (const p of pulses) {
    const key = p.created_at.slice(0, 10);
    const entry = buckets.get(key) ?? { pos: 0, total: 0 };
    entry.total += 1;
    if (p.valence === "positive") entry.pos += 1;
    buckets.set(key, entry);
  }

  const points: DailyRatioPoint[] = [];
  for (let i = 29; i >= 0; i -= 1) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    const entry = buckets.get(key);
    if (entry && entry.total > 0) {
      points.push({
        dateKey: key,
        label: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(d),
        ratio: Math.round((entry.pos / entry.total) * 100),
        count: entry.total,
      });
    }
  }

  return points;
}

export function getTopCounts(
  values: (string | null | undefined)[],
  limit = 5,
): { label: string; count: number }[] {
  const map = new Map<string, number>();
  for (const raw of values) {
    const clean = (raw ?? "").trim();
    if (!clean) continue;
    map.set(clean, (map.get(clean) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export function computeMondayKey(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

/**
 * Zero-Guilt Streaks ("Grace Days"):
 * - Resets grace days to 2 every Monday.
 * - Missing 1 or 2 days automatically spends Grace Day(s) instead of zeroing streak.
 * - Returning after missed days sets welcomeBack = true (warm message, no harsh warnings).
 */
export function computeStreakWithGrace(params: {
  now?: Date;
  prevStreak: number;
  lastStreakDate: string | null;
  graceDaysRemaining: number;
  graceResetWeek: string | null;
}): {
  streakDays: number;
  graceDaysRemaining: number;
  graceResetWeek: string;
  welcomeBack: boolean;
} {
  const now = params.now ?? new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const mondayKey = computeMondayKey(now);

  let grace =
    params.graceResetWeek === mondayKey ? params.graceDaysRemaining : 2;
  grace = Math.max(0, Math.min(2, grace));

  if (!params.lastStreakDate) {
    return {
      streakDays: 1,
      graceDaysRemaining: grace,
      graceResetWeek: mondayKey,
      welcomeBack: false,
    };
  }

  if (params.lastStreakDate === todayIso) {
    return {
      streakDays: Math.max(1, params.prevStreak),
      graceDaysRemaining: grace,
      graceResetWeek: mondayKey,
      welcomeBack: false,
    };
  }

  const prevMs = Date.parse(`${params.lastStreakDate}T00:00:00Z`);
  const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
  const diffDays = Math.round((todayMs - prevMs) / (1000 * 60 * 60 * 24));

  if (diffDays <= 1) {
    return {
      streakDays: Math.max(0, params.prevStreak) + 1,
      graceDaysRemaining: grace,
      graceResetWeek: mondayKey,
      welcomeBack: false,
    };
  }

  const missedDays = diffDays - 1;
  if (missedDays <= grace) {
    return {
      streakDays: Math.max(1, params.prevStreak) + 1,
      graceDaysRemaining: grace - missedDays,
      graceResetWeek: mondayKey,
      welcomeBack: true,
    };
  }

  // More missed days than remaining grace — soft restart with zero guilt
  return {
    streakDays: 1,
    graceDaysRemaining: 0,
    graceResetWeek: mondayKey,
    welcomeBack: true,
  };
}

export type HeatmapTone = "emerald" | "amber" | "coral" | "empty";

export interface HeatmapRow {
  slot: string;
  label: string;
  cells: { dateKey: string; tone: HeatmapTone; count: number }[];
}

function formatSlotHour(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12} ${period}` : `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function computeTimeOfDayHeatmap(
  pulses: PulseLog[],
  slots: string[],
  now = new Date(),
): {
  dayLabels: string[];
  rows: HeatmapRow[];
  insight: string;
} {
  const useSlots = (slots.length >= 4 ? slots.slice(0, 5) : ["09:00", "12:00", "15:00", "18:00", "21:00"]);
  const slotMins = useSlots.map((s) => {
    const [h, m] = s.split(":").map(Number);
    return h * 60 + m;
  });

  const dayKeys: string[] = [];
  const dayLabels: string[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    dayKeys.push(d.toISOString().slice(0, 10));
    dayLabels.push(
      new Intl.DateTimeFormat("en-US", { weekday: "narrow" }).format(d),
    );
  }

  const counts = new Map<string, { pos: number; total: number }>();
  const negBySlot = new Array<number>(useSlots.length).fill(0);

  for (const p of pulses) {
    const key = p.created_at.slice(0, 10);
    if (!dayKeys.includes(key)) continue;
    const dt = new Date(p.created_at);
    const mins = dt.getUTCHours() * 60 + dt.getUTCMinutes();

    let closestIdx = 0;
    let closestDist = Infinity;
    for (let i = 0; i < slotMins.length; i += 1) {
      const dist = Math.abs(mins - slotMins[i]);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = i;
      }
    }

    const cellKey = `${closestIdx}|${key}`;
    const entry = counts.get(cellKey) ?? { pos: 0, total: 0 };
    entry.total += 1;
    if (p.valence === "positive") entry.pos += 1;
    else negBySlot[closestIdx] += 1;
    counts.set(cellKey, entry);
  }

  const rows: HeatmapRow[] = useSlots.map((slot, idx) => ({
    slot,
    label: formatSlotHour(slot),
    cells: dayKeys.map((dk) => {
      const entry = counts.get(`${idx}|${dk}`);
      if (!entry || entry.total === 0) {
        return { dateKey: dk, tone: "empty" as const, count: 0 };
      }
      const ratio = entry.pos / entry.total;
      const tone: HeatmapTone =
        ratio >= 0.7 ? "emerald" : ratio >= 0.4 ? "amber" : "coral";
      return { dateKey: dk, tone, count: entry.total };
    }),
  }));

  const maxNeg = Math.max(...negBySlot);
  let insight = "Log Mood Checks this week to spot your toughest window.";
  if (maxNeg > 0) {
    const idx = negBySlot.indexOf(maxNeg);
    const startLabel = formatSlotHour(useSlots[idx]);
    const endLabel =
      idx + 1 < useSlots.length
        ? formatSlotHour(useSlots[idx + 1])
        : "bedtime";
    insight = `Most tough moments happen between ${startLabel} and ${endLabel}.`;
  } else if (pulses.some((p) => dayKeys.includes(p.created_at.slice(0, 10)))) {
    insight = "Steady week — zero tough spikes logged in the last 7 days.";
  }

  return { dayLabels, rows, insight };
}

/**
 * Deterministic XP + Zero-Guilt Grace Streak + SOS Reset + active_days updater.
 */
export async function awardXpAndStats(
  supabase: SupabaseClient<Database>,
  userId: string,
  action: XpAction,
): Promise<{ xp: number; level: number; streakDays: number; awarded: number }> {
  const awarded = XP_REWARDS[action];

  const { data: existing } = await supabase
    .from("user_stats")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  const nextXp = (existing?.xp ?? 0) + awarded;
  const info = getLevelInfo(nextXp);

  const streakResult = computeStreakWithGrace({
    prevStreak: existing?.streak_days ?? 0,
    lastStreakDate: existing?.last_streak_date ?? null,
    graceDaysRemaining: existing?.grace_days_remaining ?? 2,
    graceResetWeek: existing?.grace_reset_week ?? null,
  });

  const nextSosCount =
    (existing?.sos_reset_count ?? 0) + (action === "sos_reset" ? 1 : 0);

  await supabase.from("user_stats").upsert(
    {
      user_id: userId,
      xp: nextXp,
      level: info.level,
      streak_days: streakResult.streakDays,
      last_streak_date: new Date().toISOString().slice(0, 10),
      grace_days_remaining: streakResult.graceDaysRemaining,
      grace_reset_week: streakResult.graceResetWeek,
      ...(streakResult.welcomeBack
        ? { welcome_back_at: new Date().toISOString() }
        : {}),
      sos_reset_count: nextSosCount,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );

  if (action === "sos_reset") {
    await supabase.from("sos_reset_logs").insert({ user_id: userId });
  }

  await recordActiveDay(supabase, userId, 0);
  await supabase
    .from("user_profiles")
    .update({ xp: nextXp, level: info.level })
    .eq("id", userId);

  return {
    xp: nextXp,
    level: info.level,
    streakDays: streakResult.streakDays,
    awarded,
  };
}
