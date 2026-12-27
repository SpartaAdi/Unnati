-- What he tells the AI about himself is his whole life in one text. The server takes this much in one text.
alter table public.app_settings
  drop constraint app_settings_memory_check,
  add constraint app_settings_memory_check check (char_length(memory) <= 40000);
