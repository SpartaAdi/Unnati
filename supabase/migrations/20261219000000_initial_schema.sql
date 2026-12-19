-- Emotional Mastery PWA — Initial Schema
-- Single-user personal workspace with Row Level Security (RLS) enabled on every table.

create extension if not exists pgcrypto;

-- 1. user_profiles
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  version integer not null default 1 check (version > 0),
  hrcm_scores jsonb not null default '{}'::jsonb,
  strengths jsonb not null default '[]'::jsonb,
  top_patterns jsonb not null default '[]'::jsonb,
  root_beliefs jsonb not null default '[]'::jsonb,
  active_pillar text,
  rfba_map jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

-- 2. pulse_logs
create table if not exists public.pulse_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  valence text not null check (valence in ('positive', 'negative')),
  emotion text not null,
  trigger_tag text,
  note text,
  created_at timestamptz not null default timezone('utc', now())
);

-- 3. daily_checkins
create table if not exists public.daily_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day_number integer not null check (day_number > 0),
  raw_input text not null,
  positive_count integer not null default 0 check (positive_count >= 0),
  negative_count integer not null default 0 check (negative_count >= 0),
  fact_vs_story jsonb not null default '{}'::jsonb,
  conduct_audit text,
  hooponopono_script text,
  evidence_win text,
  tomorrow_anchor text,
  created_at timestamptz not null default timezone('utc', now()),
  constraint daily_checkins_user_day_unique unique (user_id, day_number)
);

-- 4. weekly_reviews
create table if not exists public.weekly_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  week_number integer not null check (week_number > 0),
  positive_ratio double precision not null default 0 check (positive_ratio >= 0 and positive_ratio <= 1),
  top_triggers jsonb not null default '[]'::jsonb,
  insights text,
  profile_updates jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  constraint weekly_reviews_user_week_unique unique (user_id, week_number)
);

-- Indexes for fast mobile timeline & trend queries
create index if not exists pulse_logs_user_created_idx
  on public.pulse_logs (user_id, created_at desc);

create index if not exists pulse_logs_user_valence_idx
  on public.pulse_logs (user_id, valence);

create index if not exists daily_checkins_user_created_idx
  on public.daily_checkins (user_id, created_at desc);

create index if not exists weekly_reviews_user_week_idx
  on public.weekly_reviews (user_id, week_number desc);

-- Enable Row Level Security
alter table public.user_profiles enable row level security;
alter table public.pulse_logs enable row level security;
alter table public.daily_checkins enable row level security;
alter table public.weekly_reviews enable row level security;

-- Policies: user_profiles (owner = auth.uid() = id)
create policy "Users can view own profile"
  on public.user_profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "Users can insert own profile"
  on public.user_profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "Users can update own profile"
  on public.user_profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Users can delete own profile"
  on public.user_profiles for delete
  to authenticated
  using ((select auth.uid()) = id);

-- Policies: pulse_logs
create policy "Users can view own pulse logs"
  on public.pulse_logs for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own pulse logs"
  on public.pulse_logs for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own pulse logs"
  on public.pulse_logs for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own pulse logs"
  on public.pulse_logs for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Policies: daily_checkins
create policy "Users can view own daily checkins"
  on public.daily_checkins for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own daily checkins"
  on public.daily_checkins for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own daily checkins"
  on public.daily_checkins for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own daily checkins"
  on public.daily_checkins for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Policies: weekly_reviews
create policy "Users can view own weekly reviews"
  on public.weekly_reviews for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own weekly reviews"
  on public.weekly_reviews for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own weekly reviews"
  on public.weekly_reviews for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own weekly reviews"
  on public.weekly_reviews for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Auto-create an empty profile row when a new auth user is created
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
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Ensure authenticated users have Data API table access (scoped by RLS)
grant select, insert, update, delete on table public.user_profiles to authenticated;
grant select, insert, update, delete on table public.pulse_logs to authenticated;
grant select, insert, update, delete on table public.daily_checkins to authenticated;
grant select, insert, update, delete on table public.weekly_reviews to authenticated;
