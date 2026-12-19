-- Final Polish: Grace Days (Zero-Guilt Streaks) & Day-30 Sprint Graduation / Archive

alter table public.user_stats
  add column if not exists grace_days_remaining integer not null default 2 check (grace_days_remaining between 0 and 2),
  add column if not exists grace_reset_week text,
  add column if not exists welcome_back_at timestamptz;

alter table public.user_profiles
  add column if not exists sprint_number integer not null default 1 check (sprint_number > 0),
  add column if not exists sprint_start_date date not null default current_date,
  add column if not exists archived_sprints jsonb not null default '[]'::jsonb,
  add column if not exists sprint_day1_snapshot jsonb not null default '{}'::jsonb;
