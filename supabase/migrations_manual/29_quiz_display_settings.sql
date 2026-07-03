-- Migration 29: Create quiz_display_settings table
-- Dedicated table for quiz visibility controls and release status.
-- This completely bypasses the bugged quizzes table cache for display settings.

CREATE TABLE IF NOT EXISTS public.quiz_display_settings (
  quiz_id UUID PRIMARY KEY REFERENCES public.quizzes(id) ON DELETE CASCADE,
  show_score_only BOOLEAN NOT NULL DEFAULT false,
  show_full_answers BOOLEAN NOT NULL DEFAULT true,
  send_notification_on_release BOOLEAN NOT NULL DEFAULT true,
  results_released BOOLEAN NOT NULL DEFAULT false,
  results_visible_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.quiz_display_settings ENABLE ROW LEVEL SECURITY;

-- Everyone can read display settings (students need them to know visibility)
CREATE POLICY "quiz_display_settings_select_all"
  ON public.quiz_display_settings FOR SELECT
  USING (true);

-- Only authenticated users can insert/update (admins via app logic)
CREATE POLICY "quiz_display_settings_insert_auth"
  ON public.quiz_display_settings FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "quiz_display_settings_update_auth"
  ON public.quiz_display_settings FOR UPDATE
  USING (auth.uid() IS NOT NULL);

-- Migrate existing data from quizzes table into quiz_display_settings
INSERT INTO public.quiz_display_settings (quiz_id, show_score_only, show_full_answers, send_notification_on_release, results_released, results_visible_at)
SELECT
  id AS quiz_id,
  COALESCE(show_score_only, false),
  COALESCE(show_full_answers, true),
  COALESCE(send_notification_on_release, true),
  COALESCE(results_released, false),
  results_visible_at
FROM public.quizzes
ON CONFLICT (quiz_id) DO NOTHING;

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_quiz_display_settings_quiz_id ON public.quiz_display_settings(quiz_id);
