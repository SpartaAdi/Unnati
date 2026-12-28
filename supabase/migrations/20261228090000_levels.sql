-- Levels with proof, personality, and one task a day.
-- Never a word of his: only numbers, the app's own names, and places in his texts.
create table public.traits (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  local_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  -- One round of twenty, each 1 to 5, null while he has not come to it.
  answers jsonb,
  constraint traits_deleted_is_empty check (deleted_at is null or answers is null)
);

-- A moment that shows how he handled something.
create table public.proofs (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  local_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  -- One of the app's own names, such as "calm". The app knows which ones there are.
  ability text check (ability ~ '^[a-z_]{1,40}$'),
  level smallint check (level between 1 and 5),
  mood_check_id uuid,
  -- false: "No, that wasn't it".
  mine boolean,
  constraint proofs_deleted_is_empty check (deleted_at is null or num_nonnulls(ability, level, mood_check_id, mine) = 0)
);

do $$
declare
  t text;
begin
  foreach t in array array['traits', 'proofs'] loop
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

alter table public.app_settings
  -- His abilities, each with the level it began at and since when.
  add column abilities jsonb,
  add constraint app_settings_abilities_deleted check (deleted_at is null or abilities is null);
alter table public.sprints
  -- Up to two sides of his personality that this plan works on.
  add column goals jsonb,
  add constraint sprints_goals_deleted check (deleted_at is null or goals is null);
alter table public.daily_cards
  add column task_done text check (task_done in ('full', 'small', 'no')),
  add constraint daily_cards_task_deleted check (deleted_at is null or task_done is null);
alter table public.talk
  -- The place in an entry that the question is about.
  add column about jsonb,
  add constraint talk_about_deleted check (deleted_at is null or about is null);

-- A device that still runs the app from before these columns can't blank them. Its deletes take them along.
create function public.unnati_goes_too() returns trigger
language plpgsql set search_path = '' as $$
begin
  return jsonb_populate_record(new, jsonb_build_object(tg_argv[0], null));
end $$;
revoke all on function public.unnati_goes_too() from public, anon, authenticated;
create trigger unnati_goes_too before insert or update on public.app_settings
  for each row when (new.deleted_at is not null) execute function public.unnati_goes_too('abilities');
create trigger unnati_goes_too before insert or update on public.sprints
  for each row when (new.deleted_at is not null) execute function public.unnati_goes_too('goals');
create trigger unnati_goes_too before insert or update on public.daily_cards
  for each row when (new.deleted_at is not null) execute function public.unnati_goes_too('task_done');
create trigger unnati_goes_too before insert or update on public.talk
  for each row when (new.deleted_at is not null) execute function public.unnati_goes_too('about');
