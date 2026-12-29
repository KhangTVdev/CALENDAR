-- MyFlow 2027 - Initial Postgres Schema, RLS Policies, and Private Storage Bucket
-- Safe to run in Supabase SQL Editor (idempotent policy/trigger setup)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Helper function to keep updated_at current on every UPDATE
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 1. USER SETTINGS (energy, weight goal, gym start/tang, meal defaults)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  age integer NOT NULL DEFAULT 23 CHECK (age BETWEEN 18 AND 60),
  sex text NOT NULL DEFAULT 'm' CHECK (sex IN ('m', 'f')),
  activity_level numeric(4,3) NOT NULL DEFAULT 1.375 CHECK (activity_level IN (1.2, 1.375, 1.55)),
  goal_kg numeric(5,2) NOT NULL DEFAULT 83 CHECK (goal_kg BETWEEN 40 AND 200),
  goal_date date NOT NULL DEFAULT DATE '2027-04-30',
  goal_from_date date NOT NULL DEFAULT (timezone('Asia/Ho_Chi_Minh', now())::date),
  goal_from_kg numeric(5,2) NOT NULL DEFAULT 90 CHECK (goal_from_kg BETWEEN 30 AND 250),
  gym_start_date date NOT NULL DEFAULT (timezone('Asia/Ho_Chi_Minh', now())::date),
  gym_tang integer CHECK (gym_tang IS NULL OR gym_tang BETWEEN 1 AND 5),
  meal_choices jsonb NOT NULL DEFAULT '{"sang":0,"trua":0,"toi":0,"phu":0}'::jsonb,
  pomodoro_auto_break boolean NOT NULL DEFAULT true,
  legacy_bp jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- ============================================================================
-- 2. WEIGHT LOGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.weight_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  log_date date NOT NULL,
  kg numeric(5,2) NOT NULL CHECK (kg BETWEEN 30 AND 250),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (user_id, log_date)
);

-- ============================================================================
-- 3. DAILY TASK CHECKS (schedule tasks checked per day)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.daily_task_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  log_date date NOT NULL,
  task_name text NOT NULL,
  done boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (user_id, log_date, task_name)
);

-- ============================================================================
-- 4. DAILY HABIT CHECKS (5 foundational habits per day)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.daily_habit_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  log_date date NOT NULL,
  habit_key text NOT NULL CHECK (habit_key IN ('water', 'protein', 'meals', 'soda', 'sleep')),
  done boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (user_id, log_date, habit_key)
);

-- ============================================================================
-- 5. DAILY MEAL LOGS (custom meals and eaten checks isolated per day)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.daily_meal_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  log_date date NOT NULL,
  meal_key text NOT NULL CHECK (meal_key IN ('sang', 'trua', 'toi', 'phu')),
  choice_index integer CHECK (choice_index IS NULL OR choice_index >= 0),
  is_custom boolean NOT NULL DEFAULT false,
  custom_name text,
  custom_kcal integer CHECK (custom_kcal IS NULL OR custom_kcal BETWEEN 1 AND 5000),
  custom_protein integer CHECK (custom_protein IS NULL OR custom_protein BETWEEN 0 AND 500),
  custom_desc text,
  checked boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (user_id, log_date, meal_key)
);

-- ============================================================================
-- 6. DAILY WATER LOGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.daily_water_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  log_date date NOT NULL,
  amount_ml integer NOT NULL DEFAULT 0 CHECK (amount_ml BETWEEN 0 AND 4000),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (user_id, log_date)
);

-- ============================================================================
-- 7. GYM SESSIONS (home toggle + completed exercises per session date)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.gym_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  log_date date NOT NULL,
  is_home boolean NOT NULL DEFAULT false,
  completed_exercises text[] NOT NULL DEFAULT '{}'::text[],
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (user_id, log_date)
);

-- ============================================================================
-- 8. GYM EXERCISE WEIGHTS (working weight & test flag per exercise)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.gym_exercise_weights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  exercise_name text NOT NULL,
  first_kg numeric(6,2) NOT NULL CHECK (first_kg >= 0),
  last_kg numeric(6,2) NOT NULL CHECK (last_kg >= 0),
  is_test boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (user_id, exercise_name)
);

-- ============================================================================
-- 9. FITNESS BENCHMARKS (4 preliminary physical test metrics)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.fitness_benchmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  metric_key text NOT NULL CHECK (metric_key IN ('r100', 'r1500', 'jump', 'pull')),
  value_text text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (user_id, metric_key)
);

-- ============================================================================
-- 10. EXAM CHECKS (11 preliminary & VB2 checklist items)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.exam_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  check_key text NOT NULL,
  done boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (user_id, check_key)
);

-- ============================================================================
-- 11. STUDY NOTES (notes per study session)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.study_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  session_name text NOT NULL,
  content text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (user_id, session_name)
);

-- ============================================================================
-- 12. STUDY RESOURCES (links and uploaded files per study session)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.study_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  session_name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('link', 'file')),
  category text NOT NULL DEFAULT 'Khác' CHECK (category IN ('Đề thi', 'Lý thuyết', 'Bài sửa', 'Video', 'Khác')),
  title text NOT NULL,
  url text,
  note text NOT NULL DEFAULT '',
  storage_path text,
  mime_type text,
  size_bytes bigint CHECK (size_bytes IS NULL OR (size_bytes >= 0 AND size_bytes <= 10485760)),
  legacy_id text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CHECK ((kind = 'link' AND url IS NOT NULL) OR (kind = 'file' AND storage_path IS NOT NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS study_resources_link_unique
  ON public.study_resources (user_id, session_name, url)
  WHERE kind = 'link';

CREATE UNIQUE INDEX IF NOT EXISTS study_resources_legacy_unique
  ON public.study_resources (user_id, legacy_id)
  WHERE legacy_id IS NOT NULL;

-- ============================================================================
-- 13. STUDY PHOTOS (compressed session photos stored in private bucket)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.study_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  session_name text NOT NULL,
  photo_date date NOT NULL,
  storage_path text NOT NULL,
  size_bytes bigint CHECK (size_bytes IS NULL OR (size_bytes >= 0 AND size_bytes <= 10485760)),
  legacy_id text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE UNIQUE INDEX IF NOT EXISTS study_photos_legacy_unique
  ON public.study_photos (user_id, legacy_id)
  WHERE legacy_id IS NOT NULL;

-- ============================================================================
-- 14. POMODORO STATE (persistent timer deadline & subject across reloads)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.pomodoro_state (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  total_sec integer NOT NULL DEFAULT 1500 CHECK (total_sec > 0),
  left_sec integer CHECK (left_sec IS NULL OR left_sec >= 0),
  end_at timestamptz,
  mode text NOT NULL DEFAULT 'focus' CHECK (mode IN ('focus', 'shortBreak', 'longBreak')),
  subject text NOT NULL DEFAULT 'Toán bấm giờ',
  last_focus_min integer NOT NULL DEFAULT 25 CHECK (last_focus_min BETWEEN 1 AND 300),
  auto_break boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- ============================================================================
-- 15. STUDY LOGS (completed Pomodoro sessions)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.study_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  log_date date NOT NULL,
  subject text NOT NULL,
  minutes integer NOT NULL CHECK (minutes > 0),
  logged_at_time text NOT NULL,
  legacy_id text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE UNIQUE INDEX IF NOT EXISTS study_logs_legacy_unique
  ON public.study_logs (user_id, legacy_id)
  WHERE legacy_id IS NOT NULL;

-- ============================================================================
-- INDEXES FOR DATE/USER QUERIES
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_weight_logs_user_date ON public.weight_logs (user_id, log_date DESC);
CREATE INDEX IF NOT EXISTS idx_daily_task_checks_user_date ON public.daily_task_checks (user_id, log_date);
CREATE INDEX IF NOT EXISTS idx_daily_habit_checks_user_date ON public.daily_habit_checks (user_id, log_date);
CREATE INDEX IF NOT EXISTS idx_daily_meal_logs_user_date ON public.daily_meal_logs (user_id, log_date);
CREATE INDEX IF NOT EXISTS idx_daily_water_logs_user_date ON public.daily_water_logs (user_id, log_date);
CREATE INDEX IF NOT EXISTS idx_gym_sessions_user_date ON public.gym_sessions (user_id, log_date);
CREATE INDEX IF NOT EXISTS idx_study_resources_user_session ON public.study_resources (user_id, session_name);
CREATE INDEX IF NOT EXISTS idx_study_photos_user_session ON public.study_photos (user_id, session_name);
CREATE INDEX IF NOT EXISTS idx_study_logs_user_date ON public.study_logs (user_id, log_date DESC);

-- ============================================================================
-- UPDATED_AT TRIGGERS
-- ============================================================================
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'user_settings',
    'weight_logs',
    'daily_task_checks',
    'daily_habit_checks',
    'daily_meal_logs',
    'daily_water_logs',
    'gym_sessions',
    'gym_exercise_weights',
    'fitness_benchmarks',
    'exam_checks',
    'study_notes',
    'study_resources',
    'pomodoro_state'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) ON ALL TABLES
-- ============================================================================
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'user_settings',
    'weight_logs',
    'daily_task_checks',
    'daily_habit_checks',
    'daily_meal_logs',
    'daily_water_logs',
    'gym_sessions',
    'gym_exercise_weights',
    'fitness_benchmarks',
    'exam_checks',
    'study_notes',
    'study_resources',
    'study_photos',
    'pomodoro_state',
    'study_logs'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);

    EXECUTE format('DROP POLICY IF EXISTS "%s_select_own" ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "%s_select_own" ON public.%I FOR SELECT TO authenticated USING (auth.uid() = user_id);', tbl, tbl);

    EXECUTE format('DROP POLICY IF EXISTS "%s_insert_own" ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "%s_insert_own" ON public.%I FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);', tbl, tbl);

    EXECUTE format('DROP POLICY IF EXISTS "%s_update_own" ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "%s_update_own" ON public.%I FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);', tbl, tbl);

    EXECUTE format('DROP POLICY IF EXISTS "%s_delete_own" ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "%s_delete_own" ON public.%I FOR DELETE TO authenticated USING (auth.uid() = user_id);', tbl, tbl);
  END LOOP;
END;
$$;

-- ============================================================================
-- PRIVATE STORAGE BUCKET & STORAGE RLS POLICIES
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('myflow-media', 'myflow-media', false, 10485760)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = 10485760;

DROP POLICY IF EXISTS "myflow_media_select_own" ON storage.objects;
CREATE POLICY "myflow_media_select_own"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'myflow-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "myflow_media_insert_own" ON storage.objects;
CREATE POLICY "myflow_media_insert_own"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'myflow-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "myflow_media_update_own" ON storage.objects;
CREATE POLICY "myflow_media_update_own"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'myflow-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'myflow-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "myflow_media_delete_own" ON storage.objects;
CREATE POLICY "myflow_media_delete_own"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'myflow-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
