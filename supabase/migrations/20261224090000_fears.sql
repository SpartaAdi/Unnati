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
