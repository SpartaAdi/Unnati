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

export const SAMPLE_PROFILE: UserProfile = {
  id: "preview-user",
  version: 1,
  hrcm_scores: {
    health: 7,
    relationships: 6,
    career: 8,
    money: 5,
  },
  strengths: ["Self-awareness", "Calm under pressure", "Pattern recognition"],
  top_patterns: [
    "Late-night rumination after unfinished work",
    "People-pleasing during tight deadlines",
    "Delaying tough money decisions until stress spikes",
  ],
  root_beliefs: [
    "Rest must be earned by perfection",
    "Conflict means someone is disappointed in me",
  ],
  blind_spots: [
    "Confusing busyness with progress on the real bottleneck",
    "Minimizing fatigue until irritability leaks into relationships",
  ],
  friction_chips: ["Overthinking", "Seeking validation", "Procrastination"],
  sprint_context: "Stop spiraling when plans change mid-week.",
  active_pillar: "Money",
  rfba_map: {
    result:
      "Review finances calmly every Sunday for 4 weeks and complete one avoided money action per week.",
    old_feelings: ["Avoidance", "Tightness in chest", "Quiet guilt"],
    new_feelings: ["Grounded clarity", "Quiet control", "Self-trust"],
    old_beliefs: [
      "Looking closely at numbers will confirm I'm behind",
      "I need a perfect plan before taking one step",
    ],
    new_beliefs: [
      "Visibility lowers anxiety faster than avoidance",
      "Small weekly reps compound into real stability",
    ],
    daily_actions: [
      "5-minute cash & expense glance after morning coffee",
      "Pause 60 seconds before any unplanned purchase",
      "Log 1 small win in tonight's check-in",
    ],
    health_maintenance:
      "Protect 7+ hours of sleep and a 20-minute daily walk to keep energy steady.",
  },
  xp: 140,
  level: 1,
  active_days: 2,
  last_active_date: "2026-12-19",
  unlocked_level: 1,
  unlock_all_override: false,
  celebrated_level: 1,
  morning_read_date: null,
  say_yes_date: null,
  tour_completed_at: "2026-12-01T00:00:00.000Z",
  onboarding_completed_at: "2026-12-01T00:00:00.000Z",
  sprint_number: 1,
  sprint_start_date: "2026-12-01",
  archived_sprints: [],
  sprint_day1_snapshot: {
    hrcm_scores: { health: 6, relationships: 5, career: 7, money: 4 },
    eq_score: 48,
    captured_at: "2026-12-01T00:00:00.000Z",
  },
  created_at: "2026-12-01T00:00:00.000Z",
};

export const SAMPLE_PULSES: PulseLog[] = [
  {
    id: "p1",
    user_id: "preview-user",
    valence: "positive",
    emotion: "Grounded",
    trigger_tag: "Morning walk",
    note: "Started the day without checking messages.",
    ai_review: {
      pattern_or_win: "Protecting your first hour kept mental noise low.",
      management_audit: "Proactive boundary before work messages arrived.",
      next_3h_nudge: "Pause 3 breaths before opening your next inbox batch.",
    },
    created_at: "2026-12-19T08:15:00.000Z",
  },
  {
    id: "p2",
    user_id: "preview-user",
    valence: "negative",
    emotion: "Tense",
    trigger_tag: "Unclear feedback",
    note: "Noticed chest tightness before reading the full thread.",
    ai_review: {
      pattern_or_win: "Body tension showed up before facts were clear.",
      management_audit: "Good catch naming it early instead of reacting.",
      next_3h_nudge: "Re-read the facts once and wait 5 minutes to reply.",
    },
    created_at: "2026-12-19T11:40:00.000Z",
  },
  {
    id: "p3",
    user_id: "preview-user",
    valence: "positive",
    emotion: "Clear",
    trigger_tag: "Deep focus",
    note: "Completed the core task before lunch.",
    ai_review: null,
    created_at: "2026-12-19T14:20:00.000Z",
  },
];

export const SAMPLE_CHECKIN: DailyCheckin = {
  id: "c1",
  user_id: "preview-user",
  day_number: 12,
  raw_input: "Caught a spiral early and stepped away for a 5-minute walk.",
  positive_count: 2,
  negative_count: 1,
  fact_vs_story: {
    bullets: [
      "Fact: The reply was short and neutral.",
      "Story: They must be upset with my progress.",
    ],
  },
  conduct_audit:
    "Paused before replying instead of firing back.\nTook a 5-min walk to reset before the follow-up call.",
  hooponopono_script: "60-Sec Reset: Slow breath, release blame, return calm.",
  evidence_win: "Held my boundary without over-explaining.",
  tomorrow_anchor: "Take one quiet hour before opening messages.",
  tomorrow_anchor_custom: false,
  created_at: "2026-12-19T20:00:00.000Z",
};

export const SAMPLE_WEEKLY_REVIEW: WeeklyReview = {
  id: "w1",
  user_id: "preview-user",
  week_number: 2,
  positive_ratio: 0.68,
  top_triggers: ["Unclear feedback", "Late-night screens", "Rushed mornings"],
  insights:
    "Your positive ratio climbed 11% this week. Most friction clustered in the 90 minutes after skipped morning resets.",
  profile_updates: {
    active_pillar: "Money",
  },
  created_at: "2026-12-18T18:00:00.000Z",
};

export const SAMPLE_USAGE_LOGS: ApiUsageLog[] = [];

export const SAMPLE_WINS: WinEntry[] = [
  {
    id: "win-1",
    user_id: "preview-user",
    situation: "Received blunt feedback in Slack",
    new_behavior: "Paused 3 breaths before replying calmly.",
    source: "checkin",
    created_at: "2026-12-19T18:00:00.000Z",
  },
];

export const SAMPLE_MORNING_QUESTION: MorningQuestion = {
  id: "mq-1",
  user_id: "preview-user",
  question_date: "2026-12-19",
  question: "If you didn't need to impress anyone today, how would you move slower?",
  answer: null,
  created_at: "2026-12-19T07:00:00.000Z",
};

export const SAMPLE_TRANSFERS: ConfidenceTransfer[] = [];

export const SAMPLE_STATS: UserStats = {
  user_id: "preview-user",
  xp: 185,
  level: 2,
  streak_days: 4,
  last_streak_date: "2026-12-19",
  grace_days_remaining: 2,
  grace_reset_week: "2026-12-14",
  welcome_back_at: null,
  sos_reset_count: 1,
  last_eq_score: 62,
  last_eq_delta: 6,
  last_milestone_key: null,
  updated_at: "2026-12-19T18:00:00.000Z",
};

export const SAMPLE_EQ_SNAPSHOTS: EqSnapshot[] = [
  {
    id: "eq-1",
    user_id: "preview-user",
    snapshot_date: "2026-12-13",
    score: 56,
    awareness: 12,
    stability: 16,
    self_control: 13,
    reframing: 15,
    created_at: "2026-12-13T18:00:00.000Z",
  },
  {
    id: "eq-2",
    user_id: "preview-user",
    snapshot_date: "2026-12-19",
    score: 62,
    awareness: 15,
    stability: 18,
    self_control: 14,
    reframing: 15,
    created_at: "2026-12-19T18:00:00.000Z",
  },
];

export const SAMPLE_EVOLUTION: ProfileEvolutionEntry[] = [
  {
    id: "ev-1",
    user_id: "preview-user",
    version: 1,
    summary: "Baseline dossier created from 2-stage diagnostic.",
    hrcm_scores: { health: 7, relationships: 6, career: 8, money: 5 },
    changes: {},
    created_at: "2026-12-01T00:00:00.000Z",
  },
];
