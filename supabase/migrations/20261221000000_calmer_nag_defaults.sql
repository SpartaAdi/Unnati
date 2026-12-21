-- Calmer default reminder rhythm: single-ping by default, gentler nag options when enabled.
alter table public.reminder_settings
  alter column nag_mode set default false,
  alter column nag_interval_mins set default 10,
  alter column max_nags set default 1;

-- Upgrade rows still using the legacy noisy default (2m interval, 3 repeats).
update public.reminder_settings
set
  nag_mode = false,
  nag_interval_mins = 10,
  max_nags = 1,
  updated_at = timezone('utc'::text, now())
where nag_mode = true
  and nag_interval_mins = 2
  and max_nags = 3;
