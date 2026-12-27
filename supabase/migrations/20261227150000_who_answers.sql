-- Which AI answers, what Claude costs, and which notices he has closed.

alter table public.app_settings
  -- Claude, Gemini, or for a while something else. Never a word of his.
  add column ai jsonb,
  -- How much credit he gets and on which day, and what his billing page said.
  add column credit jsonb,
  add column closed text[] check (cardinality(closed) <= 20),
  -- What he tells the AI about himself. He tells it by voice, and that gets long.
  drop constraint app_settings_memory_check,
  add constraint app_settings_memory_check check (char_length(memory) <= 15000),
  drop constraint app_settings_deleted_is_empty,
  add constraint app_settings_deleted_is_empty check (
    deleted_at is null
    or num_nonnulls(time_zone, slot_times, repeat_minutes, repeat_count, unlock_all, onboarded_at, memory,
      gemini_since, gemini_answered_at, hidden_names, ai, credit, closed) = 0
  );

-- What the answers of one day cost. The server counts, because only the reply itself says how long it was.
create table public.ai_use (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  local_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  deleted_at timestamptz,
  ai text check (ai in ('claude', 'gemini')),
  -- Millionths of a dollar.
  micros bigint check (micros >= 0),
  constraint ai_use_deleted_is_empty check (deleted_at is null or num_nonnulls(ai, micros) = 0),
  constraint ai_use_one_a_day unique (user_id, local_date, ai)
);
create index ai_use_sync on public.ai_use (user_id, synced_at, id);
create trigger unnati_guard before insert or update on public.ai_use
  for each row execute function public.unnati_guard();
alter table public.ai_use enable row level security;
revoke all on public.ai_use from anon, authenticated;
grant select, insert, update on public.ai_use to authenticated;
create policy "owner reads" on public.ai_use for select to authenticated
  using (user_id = (select auth.uid()));
create policy "owner adds" on public.ai_use for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "owner edits" on public.ai_use for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Adds to the day in one step, so that two replies at the same moment both count.
create function public.add_ai_use(p_day date, p_ai text, p_micros bigint) returns void
language sql security invoker set search_path = '' as $$
  insert into public.ai_use as u (id, local_date, ai, micros)
  values (gen_random_uuid(), p_day, p_ai, p_micros)
  on conflict (user_id, local_date, ai) do update
    set micros = u.micros + excluded.micros,
        -- The guard keeps the stored row unless the new one is later.
        updated_at = greatest(now(), u.updated_at + interval '1 millisecond');
$$;
revoke all on function public.add_ai_use(date, text, bigint) from public, anon;
grant execute on function public.add_ai_use(date, text, bigint) to authenticated;
