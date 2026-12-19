-- Add 2-Stage Adaptive Onboarding & Baseline Dossier fields to user_profiles

alter table public.user_profiles
  add column if not exists blind_spots jsonb not null default '[]'::jsonb,
  add column if not exists friction_chips jsonb not null default '[]'::jsonb,
  add column if not exists sprint_context text,
  add column if not exists onboarding_completed_at timestamptz;
