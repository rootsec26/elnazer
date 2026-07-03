-- Migration 30: Fix quizzes schema, clean up JSON descriptions, ensure quiz_display_settings
-- Run this in Supabase SQL Editor

-- ============================================
-- 1. Create proper content_items table (INTEGER-based FK to units.id)
--    Replaces any old integer-based system gracefully
-- ============================================
DO $$
BEGIN
  -- Check if content_items exists with integer id column (legacy schema)
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'content_items'
      AND column_name = 'id'
      AND data_type = 'integer'
  ) THEN
    -- Rename old table to preserve data
    ALTER TABLE public.content_items RENAME TO content_items_legacy;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.content_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    unit_id INTEGER NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('video', 'file', 'quiz')),
    url TEXT,
    description TEXT,
    order_index INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_content_items_unit_id ON public.content_items(unit_id);
CREATE INDEX IF NOT EXISTS idx_content_items_type ON public.content_items(type);

-- Enable RLS
ALTER TABLE public.content_items ENABLE ROW LEVEL SECURITY;

-- RLS policies
DROP POLICY IF EXISTS "content_items_select_all" ON public.content_items;
DROP POLICY IF EXISTS "content_items_insert_auth" ON public.content_items;
DROP POLICY IF EXISTS "content_items_update_auth" ON public.content_items;
DROP POLICY IF EXISTS "content_items_delete_auth" ON public.content_items;

CREATE POLICY "content_items_select_all"
  ON public.content_items FOR SELECT
  USING (true);

CREATE POLICY "content_items_insert_auth"
  ON public.content_items FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "content_items_update_auth"
  ON public.content_items FOR UPDATE
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "content_items_delete_auth"
  ON public.content_items FOR DELETE
  USING (auth.uid() IS NOT NULL);

-- ============================================
-- 2. Add unit_id column to quizzes if not exists
-- ============================================
ALTER TABLE public.quizzes ADD COLUMN IF NOT EXISTS unit_id UUID REFERENCES public.units(id) ON DELETE SET NULL;

-- Index for fast lookups by unit_id
CREATE INDEX IF NOT EXISTS idx_quizzes_unit_id ON public.quizzes(unit_id);

-- ============================================
-- 3. Ensure quiz_display_settings table exists
-- ============================================
CREATE TABLE IF NOT EXISTS public.quiz_display_settings (
  quiz_id UUID PRIMARY KEY REFERENCES public.quizzes(id) ON DELETE CASCADE,
  show_score_only BOOLEAN NOT NULL DEFAULT false,
  show_full_answers BOOLEAN NOT NULL DEFAULT true,
  send_notification_on_release BOOLEAN NOT NULL DEFAULT true,
  results_released BOOLEAN NOT NULL DEFAULT false,
  results_visible_at TIMESTAMPTZ,
  results_visibility_mode TEXT DEFAULT 'immediate',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.quiz_display_settings ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any, then recreate
DROP POLICY IF EXISTS "quiz_display_settings_select_all" ON public.quiz_display_settings;
DROP POLICY IF EXISTS "quiz_display_settings_insert_auth" ON public.quiz_display_settings;
DROP POLICY IF EXISTS "quiz_display_settings_update_auth" ON public.quiz_display_settings;

CREATE POLICY "quiz_display_settings_select_all"
  ON public.quiz_display_settings FOR SELECT
  USING (true);

CREATE POLICY "quiz_display_settings_insert_auth"
  ON public.quiz_display_settings FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "quiz_display_settings_update_auth"
  ON public.quiz_display_settings FOR UPDATE
  USING (auth.uid() IS NOT NULL);

-- Index
CREATE INDEX IF NOT EXISTS idx_quiz_display_settings_quiz_id ON public.quiz_display_settings(quiz_id);

-- ============================================
-- 4. Migrate existing data from quizzes to quiz_display_settings
-- ============================================
INSERT INTO public.quiz_display_settings (quiz_id, show_score_only, show_full_answers, send_notification_on_release, results_released, results_visible_at, results_visibility_mode)
SELECT
  id AS quiz_id,
  COALESCE(show_score_only, false),
  COALESCE(show_full_answers, true),
  COALESCE(send_notification_on_release, true),
  COALESCE(results_released, false),
  results_visible_at,
  COALESCE(results_visibility_mode, 'immediate')
FROM public.quizzes
ON CONFLICT (quiz_id) DO NOTHING;

-- ============================================
-- 5. Clean up JSON descriptions in quizzes table
--    Extract a readable description if stored as JSON
-- ============================================
DO $$
DECLARE
  quiz_record RECORD;
  parsed_desc JSONB;
  extracted_desc TEXT;
BEGIN
  FOR quiz_record IN
    SELECT id, description FROM public.quizzes
    WHERE description IS NOT NULL
      AND (description LIKE '{%' OR description LIKE '[%')
  LOOP
    BEGIN
      parsed_desc := quiz_record.description::JSONB;
      -- Try to extract a 'description' field from the JSON
      IF parsed_desc ? 'description' THEN
        extracted_desc := parsed_desc->>'description';
      ELSE
        extracted_desc := NULL; -- Clear JSON metadata dumps
      END IF;

      UPDATE public.quizzes
      SET description = extracted_desc
      WHERE id = quiz_record.id;
    EXCEPTION WHEN OTHERS THEN
      -- Not valid JSON, leave as-is
      NULL;
    END;
  END LOOP;
END $$;

-- ============================================
-- 6. Verify the quizzes_with_ratings view is up to date
-- ============================================
CREATE OR REPLACE VIEW public.quizzes_with_ratings AS
SELECT 
    q.*,
    COALESCE(AVG(r.rating), 0) AS avg_rating,
    COUNT(r.id) AS reviews_count
FROM public.quizzes q
LEFT JOIN public.reviews r ON q.id = r.quiz_id
GROUP BY q.id;
