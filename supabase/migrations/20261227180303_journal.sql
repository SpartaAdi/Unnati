-- A page from his journal: an entry on the day he wrote it, pasted later.
alter table public.mood_checks
  drop constraint mood_checks_source_check,
  add constraint mood_checks_source_check check (source in ('check', 'evening', 'activity', 'journal'));
