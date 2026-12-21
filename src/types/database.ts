export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type PulseValence = "positive" | "negative";

export type HrcmPillarKey = "health" | "relationships" | "career" | "money";

export interface HrcmScores {
  health?: number;
  relationships?: number;
  career?: number;
  money?: number;
}

export interface PulseAiReview {
  pattern_or_win: string;
  management_audit: string;
  next_3h_nudge: string;
}

export interface FactVsStory {
  fact?: string;
  story?: string;
  reframe?: string;
  bullets?: string[];
}

export interface FeelingShift {
  from: string;
  to: string;
  step: string;
}

export interface RfbaMap {
  result?: string;
  old_feelings?: string[];
  new_feelings?: string[];
  feeling_shifts?: FeelingShift[];
  old_beliefs?: string[];
  new_beliefs?: string[];
  daily_actions?: string[];
  health_maintenance?: string;
}

export interface SprintSnapshot {
  hrcm_scores?: HrcmScores;
  eq_score?: number;
  captured_at?: string;
}

export interface ArchivedSprint {
  sprint_number: number;
  pillar: string;
  start_date: string;
  end_date: string;
  day1: SprintSnapshot;
  day30: SprintSnapshot;
  review_bullets: string[];
}

export interface PushSubscriptionJson {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface Database {
  public: {
    Tables: {
      user_profiles: {
        Row: {
          id: string;
          version: number;
          hrcm_scores: HrcmScores;
          strengths: string[];
          top_patterns: string[];
          root_beliefs: string[];
          blind_spots: string[];
          friction_chips: string[];
          sprint_context: string | null;
          active_pillar: string | null;
          rfba_map: RfbaMap;
          xp: number;
          level: number;
          active_days: number;
          last_active_date: string | null;
          unlocked_level: number;
          unlock_all_override: boolean;
          celebrated_level: number;
          morning_read_date: string | null;
          say_yes_date: string | null;
          tour_completed_at: string | null;
          onboarding_completed_at: string | null;
          sprint_number: number;
          sprint_start_date: string;
          archived_sprints: ArchivedSprint[];
          sprint_day1_snapshot: SprintSnapshot;
          created_at: string;
        };
        Insert: {
          id: string;
          version?: number;
          hrcm_scores?: HrcmScores;
          strengths?: string[];
          top_patterns?: string[];
          root_beliefs?: string[];
          blind_spots?: string[];
          friction_chips?: string[];
          sprint_context?: string | null;
          active_pillar?: string | null;
          rfba_map?: RfbaMap;
          xp?: number;
          level?: number;
          active_days?: number;
          last_active_date?: string | null;
          unlocked_level?: number;
          unlock_all_override?: boolean;
          celebrated_level?: number;
          morning_read_date?: string | null;
          say_yes_date?: string | null;
          tour_completed_at?: string | null;
          onboarding_completed_at?: string | null;
          sprint_number?: number;
          sprint_start_date?: string;
          archived_sprints?: ArchivedSprint[];
          sprint_day1_snapshot?: SprintSnapshot;
          created_at?: string;
        };
        Update: {
          id?: string;
          version?: number;
          hrcm_scores?: HrcmScores;
          strengths?: string[];
          top_patterns?: string[];
          root_beliefs?: string[];
          blind_spots?: string[];
          friction_chips?: string[];
          sprint_context?: string | null;
          active_pillar?: string | null;
          rfba_map?: RfbaMap;
          xp?: number;
          level?: number;
          active_days?: number;
          last_active_date?: string | null;
          unlocked_level?: number;
          unlock_all_override?: boolean;
          celebrated_level?: number;
          morning_read_date?: string | null;
          say_yes_date?: string | null;
          tour_completed_at?: string | null;
          onboarding_completed_at?: string | null;
          sprint_number?: number;
          sprint_start_date?: string;
          archived_sprints?: ArchivedSprint[];
          sprint_day1_snapshot?: SprintSnapshot;
          created_at?: string;
        };
        Relationships: [];
      };
      pulse_logs: {
        Row: {
          id: string;
          user_id: string;
          valence: PulseValence;
          emotion: string;
          trigger_tag: string | null;
          note: string | null;
          ai_review: PulseAiReview | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          valence: PulseValence;
          emotion: string;
          trigger_tag?: string | null;
          note?: string | null;
          ai_review?: PulseAiReview | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          valence?: PulseValence;
          emotion?: string;
          trigger_tag?: string | null;
          note?: string | null;
          ai_review?: PulseAiReview | null;
          created_at?: string;
        };
        Relationships: [];
      };
      daily_checkins: {
        Row: {
          id: string;
          user_id: string;
          day_number: number;
          raw_input: string;
          positive_count: number;
          negative_count: number;
          fact_vs_story: FactVsStory;
          conduct_audit: string | null;
          hooponopono_script: string | null;
          evidence_win: string | null;
          tomorrow_anchor: string | null;
          tomorrow_anchor_custom: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          day_number: number;
          raw_input: string;
          positive_count?: number;
          negative_count?: number;
          fact_vs_story?: FactVsStory;
          conduct_audit?: string | null;
          hooponopono_script?: string | null;
          evidence_win?: string | null;
          tomorrow_anchor?: string | null;
          tomorrow_anchor_custom?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          day_number?: number;
          raw_input?: string;
          positive_count?: number;
          negative_count?: number;
          fact_vs_story?: FactVsStory;
          conduct_audit?: string | null;
          hooponopono_script?: string | null;
          evidence_win?: string | null;
          tomorrow_anchor?: string | null;
          tomorrow_anchor_custom?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      weekly_reviews: {
        Row: {
          id: string;
          user_id: string;
          week_number: number;
          positive_ratio: number;
          top_triggers: string[];
          insights: string | null;
          profile_updates: Record<string, Json>;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          week_number: number;
          positive_ratio?: number;
          top_triggers?: string[];
          insights?: string | null;
          profile_updates?: Record<string, Json>;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          week_number?: number;
          positive_ratio?: number;
          top_triggers?: string[];
          insights?: string | null;
          profile_updates?: Record<string, Json>;
          created_at?: string;
        };
        Relationships: [];
      };
      api_usage_logs: {
        Row: {
          id: string;
          user_id: string;
          task: string;
          model: string;
          input_tokens: number;
          output_tokens: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          task: string;
          model: string;
          input_tokens?: number;
          output_tokens?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          task?: string;
          model?: string;
          input_tokens?: number;
          output_tokens?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      reminder_settings: {
        Row: {
          user_id: string;
          enabled: boolean;
          timezone: string;
          slots: string[];
          nag_mode: boolean;
          nag_interval_mins: number;
          max_nags: number;
          push_subscription: PushSubscriptionJson | null;
          last_sent_key: string | null;
          updated_at: string;
        };
        Insert: {
          user_id?: string;
          enabled?: boolean;
          timezone?: string;
          slots?: string[];
          nag_mode?: boolean;
          nag_interval_mins?: number;
          max_nags?: number;
          push_subscription?: PushSubscriptionJson | null;
          last_sent_key?: string | null;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          enabled?: boolean;
          timezone?: string;
          slots?: string[];
          nag_mode?: boolean;
          nag_interval_mins?: number;
          max_nags?: number;
          push_subscription?: PushSubscriptionJson | null;
          last_sent_key?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          endpoint: string;
          subscription: PushSubscriptionJson;
          device_label: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          endpoint: string;
          subscription: PushSubscriptionJson;
          device_label?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          endpoint?: string;
          subscription?: PushSubscriptionJson;
          device_label?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      wins_vault: {
        Row: {
          id: string;
          user_id: string;
          situation: string;
          new_behavior: string;
          source: "manual" | "checkin";
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          situation: string;
          new_behavior: string;
          source?: "manual" | "checkin";
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          situation?: string;
          new_behavior?: string;
          source?: "manual" | "checkin";
          created_at?: string;
        };
        Relationships: [];
      };
      morning_questions: {
        Row: {
          id: string;
          user_id: string;
          question_date: string;
          question: string;
          answer: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          question_date: string;
          question: string;
          answer?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          question_date?: string;
          question?: string;
          answer?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      confidence_transfers: {
        Row: {
          id: string;
          user_id: string;
          source_area: string;
          certainty_feeling: string;
          target_action: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          source_area: string;
          certainty_feeling: string;
          target_action: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          source_area?: string;
          certainty_feeling?: string;
          target_action?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      user_stats: {
        Row: {
          user_id: string;
          xp: number;
          level: number;
          streak_days: number;
          last_streak_date: string | null;
          grace_days_remaining: number;
          grace_reset_week: string | null;
          welcome_back_at: string | null;
          sos_reset_count: number;
          last_eq_score: number;
          last_eq_delta: number;
          last_milestone_key: string | null;
          updated_at: string;
        };
        Insert: {
          user_id?: string;
          xp?: number;
          level?: number;
          streak_days?: number;
          last_streak_date?: string | null;
          grace_days_remaining?: number;
          grace_reset_week?: string | null;
          welcome_back_at?: string | null;
          sos_reset_count?: number;
          last_eq_score?: number;
          last_eq_delta?: number;
          last_milestone_key?: string | null;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          xp?: number;
          level?: number;
          streak_days?: number;
          last_streak_date?: string | null;
          grace_days_remaining?: number;
          grace_reset_week?: string | null;
          welcome_back_at?: string | null;
          sos_reset_count?: number;
          last_eq_score?: number;
          last_eq_delta?: number;
          last_milestone_key?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      sos_reset_logs: {
        Row: {
          id: string;
          user_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      eq_snapshots: {
        Row: {
          id: string;
          user_id: string;
          snapshot_date: string;
          score: number;
          awareness: number;
          stability: number;
          self_control: number;
          reframing: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          snapshot_date: string;
          score: number;
          awareness: number;
          stability: number;
          self_control: number;
          reframing: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          snapshot_date?: string;
          score?: number;
          awareness?: number;
          stability?: number;
          self_control?: number;
          reframing?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      profile_evolution: {
        Row: {
          id: string;
          user_id: string;
          version: number;
          summary: string;
          hrcm_scores: HrcmScores;
          changes: Record<string, Json>;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          version: number;
          summary: string;
          hrcm_scores?: HrcmScores;
          changes?: Record<string, Json>;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          version?: number;
          summary?: string;
          hrcm_scores?: HrcmScores;
          changes?: Record<string, Json>;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type UserProfile = Database["public"]["Tables"]["user_profiles"]["Row"];
export type PulseLog = Database["public"]["Tables"]["pulse_logs"]["Row"];
export type DailyCheckin = Database["public"]["Tables"]["daily_checkins"]["Row"];
export type WeeklyReview = Database["public"]["Tables"]["weekly_reviews"]["Row"];
export type ApiUsageLog = Database["public"]["Tables"]["api_usage_logs"]["Row"];
export type ReminderSettings =
  Database["public"]["Tables"]["reminder_settings"]["Row"];
export type PushSubscriptionRow =
  Database["public"]["Tables"]["push_subscriptions"]["Row"];
export type WinEntry = Database["public"]["Tables"]["wins_vault"]["Row"];
export type MorningQuestion =
  Database["public"]["Tables"]["morning_questions"]["Row"];
export type ConfidenceTransfer =
  Database["public"]["Tables"]["confidence_transfers"]["Row"];
export type UserStats = Database["public"]["Tables"]["user_stats"]["Row"];
export type EqSnapshot = Database["public"]["Tables"]["eq_snapshots"]["Row"];
export type ProfileEvolutionEntry =
  Database["public"]["Tables"]["profile_evolution"]["Row"];
