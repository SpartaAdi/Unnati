-- More room to write, and what he did to feel better.

-- He tells it by voice, and that gets long. What stands on a card each day keeps its old limit.
alter table public.mood_checks
  drop constraint mood_checks_note_check,
  add constraint mood_checks_note_check check (char_length(note) <= 15000),
  -- What he writes for an activity. It is an entry, but not one more hard moment.
  drop constraint mood_checks_source_check,
  add constraint mood_checks_source_check check (source in ('check', 'evening', 'activity'));
alter table public.situations
  drop constraint situations_note_check,
  add constraint situations_note_check check (char_length(note) <= 15000),
  drop constraint situations_words_check,
  add constraint situations_words_check check (char_length(words) <= 15000),
  drop constraint situations_outcome_check,
  add constraint situations_outcome_check check (char_length(outcome) <= 15000),
  drop constraint situations_feared_check,
  add constraint situations_feared_check check (char_length(feared) <= 15000);
alter table public.good_things
  drop constraint good_things_note_check,
  add constraint good_things_note_check check (char_length(note) <= 15000);
alter table public.evenings
  drop constraint evenings_note_check,
  add constraint evenings_note_check check (char_length(note) <= 15000);
alter table public.wins
  drop constraint wins_note_check,
  add constraint wins_note_check check (char_length(note) <= 15000);

-- Something he did for how he feels, and whether it helped. Never a word of his: what he writes is an entry.
create table public.activities (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  local_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  -- One of the app's own names, such as "walk". The app knows which ones there are.
  activity text check (activity ~ '^[a-z_]{1,40}$'),
  -- The hard entry it was for, if there was one.
  mood_check_id uuid,
  lighter boolean,
  constraint activities_deleted_is_empty check (
    deleted_at is null or num_nonnulls(activity, mood_check_id, lighter) = 0
  )
);
create index activities_sync on public.activities (user_id, synced_at, id);
create trigger unnati_guard before insert or update on public.activities
  for each row execute function public.unnati_guard();
alter table public.activities enable row level security;
revoke all on public.activities from anon, authenticated;
grant select, insert, update on public.activities to authenticated;
create policy "owner reads" on public.activities for select to authenticated
  using (user_id = (select auth.uid()));
create policy "owner adds" on public.activities for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "owner edits" on public.activities for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
