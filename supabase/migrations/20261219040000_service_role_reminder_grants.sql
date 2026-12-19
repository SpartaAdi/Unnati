-- Grant minimal server-side privileges to service_role for /api/cron/reminders

grant select, insert, update, delete on table public.reminder_settings to service_role;
grant select on table public.pulse_logs to service_role;
