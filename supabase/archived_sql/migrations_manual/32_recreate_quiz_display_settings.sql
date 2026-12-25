-- Migration 32: Recreate quiz_display_settings aligned 1:1 with frontend upsert payload
-- Run ONCE in Supabase SQL Editor.

BEGIN;

-- Drop the old table and all its dependencies
DROP TABLE IF EXISTS public.quiz_display_settings CASCADE;

-- Recreate with every column the frontend sends
CREATE TABLE public.quiz_display_settings (
    quiz_id                      UUID PRIMARY KEY REFERENCES public.quizzes(id) ON DELETE CASCADE,
    show_score_only              BOOLEAN NOT NULL DEFAULT false,
    show_full_answers            BOOLEAN NOT NULL DEFAULT true,
    send_notification_on_release BOOLEAN NOT NULL DEFAULT true,
    results_released             BOOLEAN NOT NULL DEFAULT false,
    results_visible_at           TIMESTAMPTZ,
    anti_cheat_disable_copy      BOOLEAN DEFAULT false,
    anti_cheat_tab_switch_limit  INTEGER,
    shuffle_questions            BOOLEAN DEFAULT false,
    created_at                   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index for fast lookups (PK already indexes quiz_id, but explicit name helps)
CREATE INDEX IF NOT EXISTS idx_quiz_display_settings_quiz_id ON public.quiz_display_settings(quiz_id);

-- Enable RLS
ALTER TABLE public.quiz_display_settings ENABLE ROW LEVEL SECURITY;

-- Drop stale policies if any
DROP POLICY IF EXISTS "quiz_display_settings_select_all" ON public.quiz_display_settings;
DROP POLICY IF EXISTS "quiz_display_settings_insert_auth" ON public.quiz_display_settings;
DROP POLICY IF EXISTS "quiz_display_settings_update_auth" ON public.quiz_display_settings;

-- RLS: everyone can read
CREATE POLICY "quiz_display_settings_select_all"
    ON public.quiz_display_settings FOR SELECT
    USING (true);

-- RLS: authenticated users can insert (app-level admin guard)
CREATE POLICY "quiz_display_settings_insert_auth"
    ON public.quiz_display_settings FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL);

-- RLS: authenticated users can update
CREATE POLICY "quiz_display_settings_update_auth"
    ON public.quiz_display_settings FOR UPDATE
    USING (auth.uid() IS NOT NULL);

-- Auto-set updated_at on row modification
CREATE OR REPLACE FUNCTION public.set_quiz_display_settings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_quiz_display_settings_updated_at ON public.quiz_display_settings;
CREATE TRIGGER trg_quiz_display_settings_updated_at
    BEFORE UPDATE ON public.quiz_display_settings
    FOR EACH ROW
    EXECUTE FUNCTION public.set_quiz_display_settings_updated_at();

COMMIT;

-- ============================================================
-- VERIFICATION — run these SELECTs to confirm everything matches
-- ============================================================
-- SELECT column_name, data_type, is_nullable
-- FROM information_schema.columns
-- WHERE table_schema = 'public' AND table_name = 'quiz_display_settings'
-- ORDER BY ordinal_position;
--
-- Expected columns (in order):
--   quiz_id                      uuid           NO
--   show_score_only              boolean        NO
--   show_full_answers            boolean        NO
--   send_notification_on_release boolean        NO
--   results_released             boolean        NO
--   results_visible_at           timestamptz    YES
--   anti_cheat_disable_copy      boolean        YES
--   anti_cheat_tab_switch_limit  integer        YES
--   shuffle_questions            boolean        YES
--   created_at                   timestamptz    NO
--   updated_at                   timestamptz    NO
