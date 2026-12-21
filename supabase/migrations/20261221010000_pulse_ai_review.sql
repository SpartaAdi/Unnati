-- Add instant Gemini 3-hour reflection review column to pulse_logs.
-- Existing authenticated auth.uid() RLS policies on public.pulse_logs automatically cover this column.
alter table public.pulse_logs
  add column if not exists ai_review jsonb;
