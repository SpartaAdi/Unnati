import type {
  DailyCheckin,
  PulseLog,
  UserProfile,
  WeeklyReview,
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
      "Log 1 evidence win in tonight's check-in",
    ],
    health_maintenance:
      "Protect 7+ hours of sleep and a 20-minute daily walk to keep nervous system baseline steady.",
  },
  onboarding_completed_at: "2026-12-01T00:00:00.000Z",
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
    created_at: "2026-12-19T08:15:00.000Z",
  },
  {
    id: "p2",
    user_id: "preview-user",
    valence: "negative",
    emotion: "Tense",
    trigger_tag: "Unclear feedback",
    note: "Noticed chest tightness before reading the full thread.",
    created_at: "2026-12-19T11:40:00.000Z",
  },
  {
    id: "p3",
    user_id: "preview-user",
    valence: "positive",
    emotion: "Clear",
    trigger_tag: "Deep focus",
    note: "Completed the core task before lunch.",
    created_at: "2026-12-19T14:20:00.000Z",
  },
];

export const SAMPLE_CHECKIN: DailyCheckin = {
  id: "c1",
  user_id: "preview-user",
  day_number: 12,
  raw_input: "Caught a spiral early and stepped away for a 5-minute walk.",
  positive_count: 4,
  negative_count: 2,
  fact_vs_story: {
    fact: "The reply was short and neutral.",
    story: "They are frustrated with my progress.",
    reframe: "Short messages usually mean someone is busy, not upset.",
  },
  conduct_audit: "Paused before reacting; spoke calmly on the follow-up call.",
  hooponopono_script:
    "I'm sorry. Please forgive me. Thank you. I love you.",
  evidence_win: "Held my boundary without over-explaining.",
  tomorrow_anchor: "Begin with one quiet hour before opening Slack.",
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
