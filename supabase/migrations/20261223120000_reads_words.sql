-- Gemini reads his words, but only after he says yes, and never a word written before that.
alter table public.app_settings
  -- Since when Gemini may read. Empty means no.
  add column gemini_since timestamptz,
  -- When he answered the question, yes or no, so that it is not asked again.
  add column gemini_answered_at timestamptz,
  add column hidden_names text[] check (cardinality(hidden_names) <= 200),
  drop constraint app_settings_deleted_is_empty,
  add constraint app_settings_deleted_is_empty check (
    deleted_at is null
    or num_nonnulls(time_zone, slot_times, repeat_minutes, repeat_count, unlock_all, onboarded_at, memory,
      gemini_since, gemini_answered_at, hidden_names) = 0
  );

alter table public.daily_cards
  -- Gemini's evening answer, with the ids of the entries it read. Apart from `focus`, which is his.
  add column coach jsonb,
  -- One of twelve neutral lines, because it can appear on a lock screen.
  add column practice text check (practice in (
    'breaths', 'same_day', 'ask_first', 'fact_story', 'soft_face', 'ten_minutes',
    'walk', 'quiet', 'thank', 'finish', 'small_thing', 'door'
  )),
  add column practice_done boolean,
  drop constraint daily_cards_deleted_is_empty,
  add constraint daily_cards_deleted_is_empty check (
    deleted_at is null
    or num_nonnulls(feel, remember, do_line, watch_emotion, watch_how, focus, done_at, coach, practice, practice_done) = 0
  );

alter table public.profiles
  -- The weekly review, with the ids of the entries it read.
  add column week jsonb,
  drop constraint profiles_deleted_is_empty,
  add constraint profiles_deleted_is_empty check (
    deleted_at is null
    or num_nonnulls(version, pillar_scores, interview, strengths, patterns, beliefs, blind_spots, summary, week) = 0
  );

-- As before, plus the practice of the latest days. Still no words, feelings or counts.
create or replace function public.reminder_facts()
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
    'practices', (
      select coalesce(jsonb_agg(jsonb_build_object('date', p.local_date, 'practice', p.practice, 'done', p.done)), '[]')
      from (
        select local_date, practice, coalesce(practice_done, false) as done from public.daily_cards
        where user_id = d.user_id and deleted_at is null and practice is not null
        order by local_date desc limit 3
      ) p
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
