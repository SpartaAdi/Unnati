-- Flexible 3-Hour Mood Check Reminder Settings & Persistent Alarm Nag Mode

create table if not exists public.reminder_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  timezone text not null default 'Asia/Kolkata',
  slots jsonb not null default '["09:00","12:00","15:00","18:00","21:00"]'::jsonb,
  nag_mode boolean not null default true,
  nag_interval_mins integer not null default 2 check (nag_interval_mins between 1 and 15),
  max_nags integer not null default 3 check (max_nags between 0 and 5),
  push_subscription jsonb,
  last_sent_key text,
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.reminder_settings enable row level security;

create policy "Users can view own reminder settings"
  on public.reminder_settings for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own reminder settings"
  on public.reminder_settings for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own reminder settings"
  on public.reminder_settings for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own reminder settings"
  on public.reminder_settings for delete
  to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on table public.reminder_settings to authenticated;

-- Seed default reminder settings row for existing auth user(s)
insert into public.reminder_settings (user_id)
select id from auth.users
on conflict (user_id) do nothing;

-- Auto-create default reminder settings on future auth user sign-ups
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

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
