-- Multi-device Web Push subscriptions (macOS + iPhone simultaneously)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  subscription jsonb not null,
  device_label text not null default 'Device',
  created_at timestamptz not null default now()
);

create index if not exists push_subscriptions_user_id_idx
  on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

drop policy if exists "Users can view own push subscriptions" on public.push_subscriptions;
create policy "Users can view own push subscriptions"
  on public.push_subscriptions for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own push subscriptions" on public.push_subscriptions;
create policy "Users can insert own push subscriptions"
  on public.push_subscriptions for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own push subscriptions" on public.push_subscriptions;
create policy "Users can update own push subscriptions"
  on public.push_subscriptions for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own push subscriptions" on public.push_subscriptions;
create policy "Users can delete own push subscriptions"
  on public.push_subscriptions for delete
  to authenticated
  using (auth.uid() = user_id);

grant select, insert, update, delete on table public.push_subscriptions to authenticated;
grant select, delete on table public.push_subscriptions to service_role;

-- Backfill existing single-device subscriptions from reminder_settings
insert into public.push_subscriptions (user_id, endpoint, subscription, device_label)
select
  rs.user_id,
  rs.push_subscription->>'endpoint',
  rs.push_subscription,
  case
    when (rs.push_subscription->>'endpoint') ilike '%web.push.apple.com%' then 'iPhone'
    else 'Browser Device'
  end
from public.reminder_settings rs
where rs.push_subscription is not null
  and coalesce(rs.push_subscription->>'endpoint', '') <> ''
on conflict (endpoint) do nothing;

-- Track whether Today's 1 Focus was edited manually by the user
alter table public.daily_checkins
  add column if not exists tomorrow_anchor_custom boolean not null default false;
