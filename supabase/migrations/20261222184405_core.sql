-- Unnati: everything the person writes.
-- Adds new tables only. The first version's tables are not touched.
--
-- Rules the database enforces, whatever a device sends:
--   * each row belongs to the person who wrote it, and only they can see it;
--   * the newest edit wins, and a delete is final and leaves no text behind;
--   * nothing can be hard-deleted from a device, so every device hears about a delete.

create function public.unnati_guard() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  -- A device with a fast clock must not be able to win every later edit.
  new.updated_at := date_trunc('milliseconds', least(new.updated_at, now() + interval '1 minute'));
  if tg_op = 'UPDATE' then
    if old.deleted_at is not null
      or (new.deleted_at is null and new.updated_at <= old.updated_at) then
      return null; -- keep the stored row
    end if;
    -- A delete wins even over a later edit, so its time may need to catch up.
    new.updated_at := greatest(new.updated_at, old.updated_at);
    new.user_id := old.user_id;
    new.created_at := old.created_at;
  end if;
  new.synced_at := clock_timestamp();
  return new;
end $$;

revoke all on function public.unnati_guard() from public, anon, authenticated;

create table public.app_settings (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  local_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  time_zone text,
  slot_times text[],
  unlock_all boolean,
  onboarded_at timestamptz,
  memory text check (char_length(memory) <= 600),
  constraint app_settings_deleted_is_empty check (
    deleted_at is null or num_nonnulls(time_zone, slot_times, unlock_all, onboarded_at, memory) = 0
  )
);

create table public.profiles (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  local_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  version int,
  pillar_scores jsonb,
  interview jsonb,
  strengths jsonb,
  patterns jsonb,
  beliefs jsonb,
  blind_spots jsonb,
  summary text check (char_length(summary) <= 1500),
  constraint profiles_deleted_is_empty check (
    deleted_at is null or num_nonnulls(version, pillar_scores, interview, strengths, patterns, beliefs, blind_spots, summary) = 0
  )
);

create table public.sprints (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  local_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  number int,
  pillar text check (pillar in ('health', 'relationships', 'career', 'money')),
  result text check (char_length(result) <= 1500),
  feeling_shifts jsonb,
  belief_shifts jsonb,
  daily_actions jsonb,
  starts_on date,
  ends_on date,
  status text check (status in ('active', 'archived')),
  constraint sprints_deleted_is_empty check (
    deleted_at is null or num_nonnulls(number, pillar, result, feeling_shifts, belief_shifts, daily_actions, starts_on, ends_on, status) = 0
  )
);

create table public.mood_checks (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  local_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  side text check (side in ('good', 'tough')),
  emotion text check (char_length(emotion) <= 100),
  note text check (char_length(note) <= 1500),
  source text check (source in ('check', 'evening')),
  review jsonb,
  is_private boolean,
  constraint mood_checks_deleted_is_empty check (
    deleted_at is null or num_nonnulls(side, emotion, note, source, review, is_private) = 0
  )
);

create table public.situations (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  local_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  mood_check_id uuid,
  note text check (char_length(note) <= 1500),
  fact text check (char_length(fact) <= 1500),
  story text check (char_length(story) <= 1500),
  ownership text check (ownership in ('mine', 'partly', 'not_mine')),
  choice text check (choice in ('say', 'do', 'let_go')),
  words text check (char_length(words) <= 1500),
  due_on date,
  status text check (status in ('open', 'closed')),
  outcome text check (char_length(outcome) <= 1500),
  closed_at timestamptz,
  is_private boolean,
  constraint situations_deleted_is_empty check (
    deleted_at is null or num_nonnulls(mood_check_id, note, fact, story, ownership, choice, words, due_on, status, outcome, closed_at, is_private) = 0
  )
);

create table public.good_things (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  local_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  note text check (char_length(note) <= 1500),
  constraint good_things_deleted_is_empty check (
    deleted_at is null or num_nonnulls(note) = 0
  )
);

create table public.evenings (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  local_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  note text check (char_length(note) <= 1500),
  fact_story text check (char_length(fact_story) <= 1500),
  conduct text check (char_length(conduct) <= 1500),
  suggested_win text check (char_length(suggested_win) <= 1500),
  is_private boolean,
  constraint evenings_deleted_is_empty check (
    deleted_at is null or num_nonnulls(note, fact_story, conduct, suggested_win, is_private) = 0
  )
);

create table public.daily_cards (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  local_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  feel text check (char_length(feel) <= 1500),
  remember text check (char_length(remember) <= 1500),
  do_line text check (char_length(do_line) <= 1500),
  watch_emotion text check (char_length(watch_emotion) <= 100),
  watch_how text check (char_length(watch_how) <= 1500),
  focus text check (char_length(focus) <= 1500),
  done_at timestamptz,
  constraint daily_cards_deleted_is_empty check (
    deleted_at is null or num_nonnulls(feel, remember, do_line, watch_emotion, watch_how, focus, done_at) = 0
  )
);

create table public.wins (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  local_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  note text check (char_length(note) <= 1500),
  situation_id uuid,
  source text check (source in ('suggested', 'manual')),
  constraint wins_deleted_is_empty check (
    deleted_at is null or num_nonnulls(note, situation_id, source) = 0
  )
);

do $$
declare
  t text;
begin
  foreach t in array array[
    'app_settings',
    'profiles',
    'sprints',
    'mood_checks',
    'situations',
    'good_things',
    'evenings',
    'daily_cards',
    'wins'
  ] loop
    execute format('create index %I on public.%I (user_id, synced_at, id)', t || '_sync', t);
    execute format('create trigger unnati_guard before insert or update on public.%I
      for each row execute function public.unnati_guard()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format('create policy "owner reads" on public.%I for select to authenticated
      using (user_id = (select auth.uid()))', t);
    execute format('create policy "owner adds" on public.%I for insert to authenticated
      with check (user_id = (select auth.uid()))', t);
    execute format('create policy "owner edits" on public.%I for update to authenticated
      using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
