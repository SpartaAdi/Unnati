-- Unnati Upgrade: Level 1 Daily Loop, Tour State, XP/Level, and AI Usage Logs

alter table public.user_profiles
  add column if not exists xp integer not null default 0 check (xp >= 0),
  add column if not exists level integer not null default 1 check (level >= 1),
  add column if not exists morning_read_date date,
  add column if not exists say_yes_date date,
  add column if not exists tour_completed_at timestamptz;

-- api_usage_logs: lightweight call & estimated token counter for spend monitoring
create table if not exists public.api_usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  task text not null,
  model text not null,
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists api_usage_logs_user_created_idx
  on public.api_usage_logs (user_id, created_at desc);

alter table public.api_usage_logs enable row level security;

create policy "Users can view own api usage logs"
  on public.api_usage_logs for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own api usage logs"
  on public.api_usage_logs for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own api usage logs"
  on public.api_usage_logs for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own api usage logs"
  on public.api_usage_logs for delete
  to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on table public.api_usage_logs to authenticated;
