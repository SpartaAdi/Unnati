-- Progressive Unlocking System + Level 2 & Level 3 Tables

alter table public.user_profiles
  add column if not exists active_days integer not null default 0 check (active_days >= 0),
  add column if not exists last_active_date date,
  add column if not exists unlocked_level integer not null default 1 check (unlocked_level between 1 and 3),
  add column if not exists unlock_all_override boolean not null default false,
  add column if not exists celebrated_level integer not null default 1 check (celebrated_level between 1 and 3);

-- Wins Vault (Level 2): auto-collected from Evening Check-Ins + manual 1-tap logs
create table if not exists public.wins_vault (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  situation text not null,
  new_behavior text not null,
  source text not null default 'manual' check (source in ('manual', 'checkin')),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists wins_vault_user_created_idx
  on public.wins_vault (user_id, created_at desc);

alter table public.wins_vault enable row level security;

create policy "Users can view own wins"
  on public.wins_vault for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own wins"
  on public.wins_vault for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own wins"
  on public.wins_vault for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own wins"
  on public.wins_vault for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on table public.wins_vault to authenticated;

-- Morning Deep Questions (Level 3): cached by date so API is never called twice/day
create table if not exists public.morning_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_date date not null,
  question text not null,
  answer text,
  created_at timestamptz not null default timezone('utc', now()),
  constraint morning_questions_user_date_unique unique (user_id, question_date)
);

create index if not exists morning_questions_user_date_idx
  on public.morning_questions (user_id, question_date desc);

alter table public.morning_questions enable row level security;

create policy "Users can view own morning questions"
  on public.morning_questions for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own morning questions"
  on public.morning_questions for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own morning questions"
  on public.morning_questions for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own morning questions"
  on public.morning_questions for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on table public.morning_questions to authenticated;

-- Confidence Transfers (Level 3): borrow certainty from a strong area onto the 30-day sprint pillar
create table if not exists public.confidence_transfers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  source_area text not null,
  certainty_feeling text not null,
  target_action text not null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists confidence_transfers_user_created_idx
  on public.confidence_transfers (user_id, created_at desc);

alter table public.confidence_transfers enable row level security;

create policy "Users can view own confidence transfers"
  on public.confidence_transfers for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own confidence transfers"
  on public.confidence_transfers for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own confidence transfers"
  on public.confidence_transfers for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own confidence transfers"
  on public.confidence_transfers for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on table public.confidence_transfers to authenticated;
