-- Reminders: his times, his devices, and what was already sent.
--
-- Nobody reads or writes the two new tables directly, not even the sender.
-- Everything goes through the functions below, and none of them returns his words.

alter table public.app_settings
  add column repeat_minutes smallint check (repeat_minutes in (5, 10, 15)),
  add column repeat_count smallint check (repeat_count in (1, 2)),
  add constraint app_settings_four_times check (cardinality(slot_times) = 4),
  drop constraint app_settings_deleted_is_empty,
  add constraint app_settings_deleted_is_empty check (
    deleted_at is null
    or num_nonnulls(time_zone, slot_times, repeat_minutes, repeat_count, unlock_all, onboarded_at, memory) = 0
  );

create table public.push_devices (
  -- Only the push services of Apple, Google, Mozilla and Microsoft, so the sender can't be pointed anywhere else.
  endpoint text primary key check (
    endpoint ~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'
    and char_length(endpoint) <= 1000
  ),
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 200),
  -- Where the app was opened. A preview and the live site are two devices to the phone, and this tells them apart.
  origin text not null check (origin ~ '^(https://[a-z0-9.-]+|http://localhost)(:[0-9]+)?$'),
  label text check (char_length(label) <= 40),
  created_at timestamptz not null default now()
);
create index push_devices_user on public.push_devices (user_id);

-- One row per reminder sent. The key makes a second one impossible.
create table public.reminder_log (
  user_id uuid not null references auth.users (id) on delete cascade,
  local_date date not null,
  slot smallint not null check (slot between 0 and 3),
  attempt smallint not null check (attempt between 0 and 2),
  sent_at timestamptz not null default now(),
  primary key (user_id, local_date, slot, attempt)
);

alter table public.push_devices enable row level security;
alter table public.reminder_log enable row level security;
revoke all on public.push_devices, public.reminder_log from anon, authenticated, service_role;

-- For someone signed in ------------------------------------------------------

-- Answers whether this address was already saved. If the app thought so and it was not, then the sender
-- has dropped it, because Apple or Google refused it, and the phone needs a new one.
create function public.save_device(endpoint text, p256dh text, auth text, origin text, label text)
returns boolean language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  known boolean := exists (
    select 1 from public.push_devices d where d.endpoint = $1 and d.user_id = (select auth.uid())
  );
begin
  insert into public.push_devices as d (endpoint, user_id, p256dh, auth, origin, label)
  values ($1, (select auth.uid()), $2, $3, $4, $5)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
        origin = excluded.origin, label = excluded.label;
  return known;
end $$;

create function public.remove_device(endpoint text)
returns void language sql security definer set search_path = '' as $$
  delete from public.push_devices d where d.endpoint = $1 and d.user_id = (select auth.uid());
$$;

create function public.push_public_key()
returns text language sql stable security definer set search_path = '' as $$
  select decrypted_secret::json ->> 'public' from vault.decrypted_secrets where name = 'reminder_push_keys';
$$;

-- For the sender -------------------------------------------------------------

-- Times only: never words, sides, feelings, or whether an entry is private.
create function public.reminder_facts()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id', d.user_id,
    'time_zone', s.time_zone,
    'slot_times', s.slot_times,
    'repeat_minutes', s.repeat_minutes,
    'repeat_count', s.repeat_count,
    'last_wrote', (
      select max(m.created_at) from public.mood_checks m
      where m.user_id = d.user_id and m.deleted_at is null and m.created_at < now() + interval '5 minutes'
    ),
    'closed', (
      select coalesce(jsonb_agg(e.local_date), '[]') from (
        select distinct local_date from public.evenings
        where user_id = d.user_id and deleted_at is null order by local_date desc limit 3
      ) e
    ),
    'devices', d.devices
  )), '[]')
  from (
    select user_id, jsonb_agg(jsonb_build_object(
      'endpoint', endpoint, 'p256dh', p256dh, 'auth', auth
    ) order by created_at) as devices
    from public.push_devices group by user_id
  ) d
  left join lateral (
    select * from public.app_settings a
    where a.user_id = d.user_id and a.deleted_at is null order by a.updated_at desc limit 1
  ) s on true;
$$;

-- The key that the timer shows, and the pair that signs the messages. Saves the given pair only if there is none.
create function public.reminder_keys(new_public text, new_private text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  pair json;
begin
  perform pg_advisory_xact_lock(hashtext('reminder_push_keys'));
  select decrypted_secret::json into pair from vault.decrypted_secrets where name = 'reminder_push_keys';
  if pair is null and new_public is not null and new_private is not null then
    pair := json_build_object('public', new_public, 'private', new_private);
    perform vault.create_secret(pair::text, 'reminder_push_keys');
  end if;
  return jsonb_build_object(
    'call', (select decrypted_secret from vault.decrypted_secrets where name = 'reminder_call_key'),
    'public', pair ->> 'public',
    'private', pair ->> 'private'
  );
end $$;

create function public.claim_reminder(user_id uuid, local_date date, slot smallint, attempt smallint)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  -- Repeats come within the hour. Anything later means that he moved the time, or changed time zone,
  -- after this one had already come, and it must not come back.
  if exists (
    select 1 from public.reminder_log l
    where l.user_id = $1 and l.local_date = $2 and l.slot = $3 and l.sent_at < now() - interval '1 hour'
  ) then
    return false;
  end if;
  insert into public.reminder_log values ($1, $2, $3, $4) on conflict do nothing;
  return found;
end $$;

create function public.release_reminder(user_id uuid, local_date date, slot smallint, attempt smallint)
returns void language sql security definer set search_path = '' as $$
  delete from public.reminder_log l where l.user_id = $1 and l.local_date = $2 and l.slot = $3 and l.attempt = $4;
$$;

create function public.forget_device(endpoint text)
returns void language sql security definer set search_path = '' as $$
  delete from public.push_devices d where d.endpoint = $1;
$$;

revoke all on function
  public.save_device(text, text, text, text, text),
  public.remove_device(text),
  public.push_public_key(),
  public.reminder_facts(),
  public.reminder_keys(text, text),
  public.claim_reminder(uuid, date, smallint, smallint),
  public.release_reminder(uuid, date, smallint, smallint),
  public.forget_device(text)
from public, anon, authenticated, service_role;

grant execute on function
  public.save_device(text, text, text, text, text),
  public.remove_device(text),
  public.push_public_key()
to authenticated;

grant execute on function
  public.reminder_facts(),
  public.reminder_keys(text, text),
  public.claim_reminder(uuid, date, smallint, smallint),
  public.release_reminder(uuid, date, smallint, smallint),
  public.forget_device(text)
to service_role;

select vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text, 'reminder_call_key');
