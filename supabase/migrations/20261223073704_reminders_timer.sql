-- The timer that asks the `remind` function, every 5 minutes, to send what is due.
-- Not run in tests, because it needs Supabase's own extensions and calls the live project.
-- To stop every reminder at once: select cron.unschedule('unnati-reminders');

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- The key is read from the Vault on each run, so it is never written in the timer itself.
select cron.schedule('unnati-reminders', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://zksdksllfapvcsngldql.supabase.co/functions/v1/remind',
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-call-key', (select decrypted_secret from vault.decrypted_secrets where name = 'reminder_call_key')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
$$);

-- Sundays: old notes about what was sent, and the timer's own history.
select cron.schedule('unnati-reminders-tidy', '17 3 * * 0', $$
  delete from public.reminder_log where sent_at < now() - interval '30 days';
  delete from cron.job_run_details where end_time < now() - interval '7 days';
$$);
