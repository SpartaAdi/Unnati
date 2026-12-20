import type { HrcmPillarKey, HrcmScores, UserProfile } from "@/types/database";

export interface HrcmPillarMeta {
  key: HrcmPillarKey;
  label: string;
  prompt: string;
  scoreBands: {
    low: string;      // 0–3
    mid: string;      // 4–6
    good: string;     // 7–8
    thriving: string; // 9–10
  };
  accentText: string;
  accentBg: string;
  accentSoft: string;
  sliderHex: string;
}

export const HRCM_PILLARS: HrcmPillarMeta[] = [
  {
    key: "health",
    label: "Health",
    prompt: "Sleep, energy, movement, and nervous system steadiness.",
    scoreBands: {
      low: "Drained, low stamina, neglecting body",
      mid: "Inconsistent energy, sluggish, irregular routine",
      good: "Steady energy, regular movement, mostly disciplined",
      thriving: "High stamina, calm nervous system, strong daily routine",
    },
    accentText: "text-emerald",
    accentBg: "bg-emerald",
    accentSoft: "bg-emerald-soft",
    sliderHex: "#10B981",
  },
  {
    key: "relationships",
    label: "Relationships",
    prompt: "Depth, honesty, boundaries, and emotional presence.",
    scoreBands: {
      low: "Guarded, frequent friction, weak boundaries or feeling unseen",
      mid: "Polite on the surface, occasional tension or over-explaining",
      good: "Open, mostly honest, healthy give-and-take with trusted people",
      thriving: "Deep trust, clear calm boundaries, emotionally present",
    },
    accentText: "text-indigo",
    accentBg: "bg-indigo",
    accentSoft: "bg-indigo-soft",
    sliderHex: "#6366F1",
  },
  {
    key: "career",
    label: "Career",
    prompt: "Focus, leverage, craft, and work-life clarity.",
    scoreBands: {
      low: "Burned out, reactive, unclear direction or dreading workdays",
      mid: "Getting by, scattered focus, occasional work stress spillover",
      good: "Clear priorities, steady output, growing leverage in your craft",
      thriving: "Deep focus, high impact, calm ownership and boundaries",
    },
    accentText: "text-amber",
    accentBg: "bg-amber",
    accentSoft: "bg-amber-soft",
    sliderHex: "#F59E0B",
  },
  {
    key: "money",
    label: "Money",
    prompt: "Security, runway, calm decisions, and earning momentum.",
    scoreBands: {
      low: "Anxious about bills, reactive spending, or avoiding numbers",
      mid: "Covering basics, inconsistent saving, occasional money worry",
      good: "Solid cushion, clear tracking, steady calm financial choices",
      thriving: "Strong runway, abundant mindset, disciplined wealth building",
    },
    accentText: "text-coral",
    accentBg: "bg-coral",
    accentSoft: "bg-coral-soft",
    sliderHex: "#F43F5E",
  },
];

export function getHrcmBandDescription(
  pillar: HrcmPillarMeta,
  score: number,
): string {
  if (score <= 3) return pillar.scoreBands.low;
  if (score <= 6) return pillar.scoreBands.mid;
  if (score <= 8) return pillar.scoreBands.good;
  return pillar.scoreBands.thriving;
}

export const FRICTION_CHIPS = [
  "Overthinking",
  "Venting at work",
  "Seeking validation",
  "Easily frustrated",
  "Boundary blur",
  "Restlessness",
  "Procrastination",
  "Self-criticism",
  "People-pleasing",
  "Doomscrolling",
] as const;

export const MIN_DIAGNOSTIC_QUESTIONS = 6;
export const TARGET_DIAGNOSTIC_QUESTIONS = 7;
export const MAX_DIAGNOSTIC_QUESTIONS = 8;

export function getLowestPillars(scores: HrcmScores): HrcmPillarMeta[] {
  const entries = HRCM_PILLARS.map((pillar) => ({
    pillar,
    score: scores[pillar.key] ?? 5,
  }));
  const minScore = Math.min(...entries.map((e) => e.score));
  // Include pillars within 1 point of the lowest (max 2) so Gemini stays sharply focused.
  const focused = entries
    .filter((e) => e.score <= minScore + 1)
    .sort((a, b) => a.score - b.score)
    .slice(0, 2)
    .map((e) => e.pillar);

  return focused.length > 0 ? focused : [HRCM_PILLARS[0]];
}

export function isOnboardingComplete(
  profile: UserProfile | null | undefined,
): boolean {
  if (!profile) return false;
  if (profile.onboarding_completed_at) return true;
  // Backward-compatible fallback if a profile was manually populated.
  return Boolean(profile.active_pillar && profile.strengths?.length > 0);
}

export interface InterviewMessage {
  role: "assistant" | "user";
  content: string;
  focusArea?: string;
}

export interface InterviewTurnResponse {
  question: string;
  focusArea: string;
  done: boolean;
  questionNumber: number;
  targetTotal: number;
}

export interface DossierSynthesis {
  strengths: string[];
  top_patterns: string[];
  root_beliefs: string[];
  blind_spots: string[];
  active_pillar: "Health" | "Relationships" | "Career" | "Money";
  rfba_map: {
    result: string;
    old_feelings: string[];
    new_feelings: string[];
    old_beliefs: string[];
    new_beliefs: string[];
    daily_actions: string[];
    health_maintenance: string;
  };
}
