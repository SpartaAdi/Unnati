import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, UserProfile } from "@/types/database";

export type UnlockLevel = 1 | 2 | 3;

export const LEVEL_THRESHOLDS: Record<UnlockLevel, number> = {
  1: 0,
  2: 3,
  3: 7,
};

export interface LevelToolMeta {
  id: string;
  name: string;
  level: UnlockLevel;
  summary: string;
}

export const LEVEL_TOOLS: LevelToolMeta[] = [
  {
    id: "morning_read",
    name: "Morning Read",
    level: 1,
    summary: "Daily beliefs, feelings, and Say Yes Today.",
  },
  {
    id: "mood_check",
    name: "Mood Check",
    level: 1,
    summary: "2-tap mood rhythm with 15s body shift.",
  },
  {
    id: "evening_checkin",
    name: "Evening Check-In",
    level: 1,
    summary: "Voice or text wrap-up + Tomorrow's 1 Rule.",
  },
  {
    id: "sos_reset",
    name: "SOS Reset",
    level: 2,
    summary: "10-min cooldown + grounded Fact vs. Story + 60-Sec Reset.",
  },
  {
    id: "wins_vault",
    name: "Wins Vault",
    level: 2,
    summary: "Proof feed of every calm new behavior.",
  },
  {
    id: "morning_question",
    name: "Morning Deep Question",
    level: 3,
    summary: "1 sharp non-work perspective question cached daily.",
  },
  {
    id: "solo_calm",
    name: "Solo Calm Timer",
    level: 3,
    summary: "5 / 10 / 15-min silence practice with breathing circle.",
  },
  {
    id: "confidence_transfer",
    name: "Confidence Transfer",
    level: 3,
    summary: "Borrow certainty from a strong area for your 30-day focus.",
  },
  {
    id: "weekly_calibration",
    name: "Weekly Living Calibration",
    level: 3,
    summary: "Deep weekly pattern synthesis powered by Gemini.",
  },
];

export function computeUnlockedLevel(activeDays: number): UnlockLevel {
  if (activeDays >= LEVEL_THRESHOLDS[3]) return 3;
  if (activeDays >= LEVEL_THRESHOLDS[2]) return 2;
  return 1;
}

export function getEffectiveLevel(
  profile:
    | Pick<UserProfile, "active_days" | "unlocked_level" | "unlock_all_override">
    | null
    | undefined,
): UnlockLevel {
  if (!profile) return 1;
  if (profile.unlock_all_override) return 3;
  const computed = computeUnlockedLevel(profile.active_days ?? 0);
  return Math.max(1, Math.min(3, Math.max(profile.unlocked_level ?? 1, computed))) as UnlockLevel;
}

export interface NextUnlockInfo {
  nextLevel: 2 | 3;
  activeDays: number;
  requiredDays: number;
  remainingDays: number;
  progressPct: number;
  headline: string;
  tools: LevelToolMeta[];
}

export function getNextUnlockInfo(
  profile:
    | Pick<UserProfile, "active_days" | "unlocked_level" | "unlock_all_override">
    | null
    | undefined,
): NextUnlockInfo | null {
  const effectiveLevel = getEffectiveLevel(profile);
  if (effectiveLevel >= 3) return null;

  const activeDays = Math.max(0, profile?.active_days ?? 0);
  const nextLevel: 2 | 3 = effectiveLevel === 1 ? 2 : 3;
  const requiredDays = LEVEL_THRESHOLDS[nextLevel];
  const remainingDays = Math.max(0, requiredDays - activeDays);
  const progressPct = Math.min(100, Math.round((activeDays / requiredDays) * 100));
  const tools = LEVEL_TOOLS.filter((t) => t.level === nextLevel);

  const primaryLabel =
    nextLevel === 2
      ? "SOS Reset & Wins Vault"
      : "Morning Deep Question, Solo Calm & more";

  return {
    nextLevel,
    activeDays,
    requiredDays,
    remainingDays,
    progressPct,
    headline: `${activeDays} of ${requiredDays} active days to unlock ${primaryLabel}`,
    tools,
  };
}

/**
 * Increments active_days at most once per calendar date and advances unlocked_level.
 */
export async function recordActiveDay(
  supabase: SupabaseClient<Database>,
  userId: string,
  xpBonus = 0,
): Promise<{
  activeDays: number;
  unlockedLevel: UnlockLevel;
  justUnlocked: boolean;
}> {
  const todayIso = new Date().toISOString().slice(0, 10);

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("active_days, last_active_date, unlocked_level, xp, level")
    .eq("id", userId)
    .maybeSingle();

  const currentDays = profile?.active_days ?? 0;
  const alreadyCountedToday = profile?.last_active_date === todayIso;
  const nextDays = alreadyCountedToday ? currentDays : currentDays + 1;
  const prevLevel = Math.max(1, Math.min(3, profile?.unlocked_level ?? 1)) as UnlockLevel;
  const nextLevel = Math.max(prevLevel, computeUnlockedLevel(nextDays)) as UnlockLevel;
  const nextXp = (profile?.xp ?? 0) + xpBonus;
  const nextProfileLevel = Math.max(1, Math.floor(nextXp / 200) + 1);

  await supabase
    .from("user_profiles")
    .update({
      active_days: nextDays,
      last_active_date: todayIso,
      unlocked_level: nextLevel,
      xp: nextXp,
      level: nextProfileLevel,
    })
    .eq("id", userId);

  return {
    activeDays: nextDays,
    unlockedLevel: nextLevel,
    justUnlocked: nextLevel > prevLevel,
  };
}
