-- MyFlow 2027 - Add customizable weekly schedule JSON column to user_settings
ALTER TABLE public.user_settings
ADD COLUMN IF NOT EXISTS custom_weekly_schedule jsonb;
