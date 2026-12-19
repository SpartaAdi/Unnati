-- Gamification Engine, Live EQ Score Snapshots, SOS Reset Logs & Profile Evolution Timeline

-- 1. user_stats: deterministic XP, 5-level ladder, streak, SOS count, EQ tracking
create table if not exists public.user_stats (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  xp integer not null default 0 check (xp >= 0),
  level integer not null default 1 check (level between 1 and 5),
  streak_days integer not null default 0 check (streak_days >= 0),
  last_streak_date date,
  sos_reset_count integer not null default 0 check (sos_reset_count >= 0),
  last_eq_score integer not null default 0 check (last_eq_score between 0 and 100),
  last_eq_delta integer not null default 0,
  last_milestone_key text,
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2. sos_reset_logs: counts SOS Resets used (privacy-first, no raw text stored)
create table if not exists public.sos_reset_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists sos_reset_logs_user_created_idx
  on public.sos_reset_logs (user_id, created_at desc);

-- 3. eq_snapshots: daily 0-100 EQ index history for trend mini-chart & weekly delta
create table if not exists public.eq_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  snapshot_date date not null,
  score integer not null check (score between 0 and 100),
  awareness integer not null check (awareness between 0 and 25),
  stability integer not null check (stability between 0 and 25),
  self_control integer not null check (self_control between 0 and 25),
  reframing integer not null check (reframing between 0 and 25),
  created_at timestamptz not null default timezone('utc', now()),
  constraint eq_snapshots_user_date_unique unique (user_id, snapshot_date)
);

create index if not exists eq_snapshots_user_date_idx
  on public.eq_snapshots (user_id, snapshot_date desc);

-- 4. profile_evolution: versioned timeline from Weekly Living Calibration approvals
create table if not exists public.profile_evolution (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version integer not null check (version > 0),
  summary text not null,
  hrcm_scores jsonb not null default '{}'::jsonb,
  changes jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists profile_evolution_user_created_idx
  on public.profile_evolution (user_id, created_at desc);

-- Enable RLS on all 4 new tables
alter table public.user_stats enable row level security;
alter table public.sos_reset_logs enable row level security;
alter table public.eq_snapshots enable row level security;
alter table public.profile_evolution enable row level security;

-- Policies: user_stats
create policy "Users can view own stats"
  on public.user_stats for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can insert own stats"
  on public.user_stats for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users can update own stats"
  on public.user_stats for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users can delete own stats"
  on public.user_stats for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Policies: sos_reset_logs
create policy "Users can view own sos reset logs"
  on public.sos_reset_logs for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can insert own sos reset logs"
  on public.sos_reset_logs for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users can update own sos reset logs"
  on public.sos_reset_logs for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users can delete own sos reset logs"
  on public.sos_reset_logs for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Policies: eq_snapshots
create policy "Users can view own eq snapshots"
  on public.eq_snapshots for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can insert own eq snapshots"
  on public.eq_snapshots for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users can update own eq snapshots"
  on public.eq_snapshots for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users can delete own eq snapshots"
  on public.eq_snapshots for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Policies: profile_evolution
create policy "Users can view own profile evolution"
  on public.profile_evolution for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can insert own profile evolution"
  on public.profile_evolution for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users can update own profile evolution"
  on public.profile_evolution for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users can delete own profile evolution"
  on public.profile_evolution for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on table public.user_stats to authenticated;
grant select, insert, update, delete on table public.sos_reset_logs to authenticated;
grant select, insert, update, delete on table public.eq_snapshots to authenticated;
grant select, insert, update, delete on table public.profile_evolution to authenticated;

-- Seed user_stats for existing user(s) from current user_profiles.xp
insert into public.user_stats (user_id, xp, level)
select
  id,
  coalesce(xp, 0),
  case
    when coalesce(xp, 0) >= 1400 then 5
    when coalesce(xp, 0) >= 800 then 4
    when coalesce(xp, 0) >= 400 then 3
    when coalesce(xp, 0) >= 150 then 2
    else 1
  end
from public.user_profiles
on conflict (user_id) do nothing;

-- Keep handle_new_user() seeding all three per-user rows
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_profiles (id)
  values (new.id)
  on conflict (id) do nothing;

  insert into public.reminder_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.user_stats (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
