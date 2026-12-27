-- What he is asked and what he tells: the first talk, "Tell me more", and later the talk on Sunday.
create table public.talk (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  local_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  kind text check (kind in ('first', 'more', 'sunday')),
  -- Which question of that talk.
  n smallint check (n > 0),
  question text check (char_length(question) <= 300),
  answer text check (char_length(answer) <= 15000),
  -- He left it out. In a field of its own: the other device may have his answer.
  skipped boolean,
  -- He said that the hard words in it are about something long over.
  past boolean,
  -- An AI has read this answer, and saw no danger in it.
  seen boolean,
  constraint talk_deleted_is_empty check (
    deleted_at is null or num_nonnulls(kind, n, question, answer, skipped, past, seen) = 0
  )
);

-- One line of his profile. Since when is local_date.
create table public.facts (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  local_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  part text check (part in ('short', 'drives', 'people', 'now', 'strengths', 'going', 'helps', 'talk')),
  line text check (char_length(line) <= 300),
  -- Only for what drives him: what sets it off, what he does, and a truer thought.
  more jsonb,
  -- Where he said it: places in his own texts, never a copy of the words.
  sources jsonb,
  -- true: "That's me". false: "Not me". Null: new.
  mine boolean,
  -- The day it stopped being true.
  until date,
  constraint facts_deleted_is_empty check (
    deleted_at is null or num_nonnulls(part, line, more, sources, mine, until) = 0
  )
);

do $$
declare
  t text;
begin
  foreach t in array array['talk', 'facts'] loop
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
