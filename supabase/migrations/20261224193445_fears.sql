-- What he fears before he says or does something, and how it went. Confidence grows from comparing the two.
alter table public.situations
  -- "What do I think will go wrong?" Before a meeting there is no entry, so `mood_check_id` stays empty.
  add column feared text check (char_length(feared) <= 1500),
  -- "Did it go as you feared?" What happened is in `outcome`.
  add column came_true text check (came_true in ('no', 'partly', 'yes')),
  drop constraint situations_deleted_is_empty,
  add constraint situations_deleted_is_empty check (
    deleted_at is null
    or num_nonnulls(mood_check_id, note, fact, story, ownership, choice, words, due_on, status, outcome, closed_at,
      is_private, feared, came_true) = 0
  );

-- A device that still runs the app from before these two columns can't blank them. Its deletes take them along.
create function public.unnati_fear_goes_too() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.feared := null;
  new.came_true := null;
  return new;
end $$;
revoke all on function public.unnati_fear_goes_too() from public, anon, authenticated;
create trigger unnati_fear_goes_too before insert or update on public.situations
  for each row when (new.deleted_at is not null) execute function public.unnati_fear_goes_too();
