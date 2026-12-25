-- Migration 38: Fix quiz_display_settings - Add missing results_visibility_mode column
-- Run ONCE in Supabase SQL Editor.
-- This ensures the table has ALL columns the frontend code expects.

BEGIN;

-- Add results_visibility_mode column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
        AND table_name = 'quiz_display_settings'
        AND column_name = 'results_visibility_mode'
    ) THEN
        ALTER TABLE public.quiz_display_settings
        ADD COLUMN results_visibility_mode TEXT DEFAULT 'immediate';
    END IF;
END $$;

-- Ensure the column has a proper CHECK constraint
DO $$
BEGIN
    -- Drop existing constraint if any
    ALTER TABLE public.quiz_display_settings
    DROP CONSTRAINT IF EXISTS quiz_display_settings_results_visibility_mode_check;

    -- Add CHECK constraint for valid modes
    ALTER TABLE public.quiz_display_settings
    ADD CONSTRAINT quiz_display_settings_results_visibility_mode_check
    CHECK (results_visibility_mode IN ('immediate', 'delayed', 'manual'));
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Set default value for existing rows
UPDATE public.quiz_display_settings
SET results_visibility_mode = 'immediate'
WHERE results_visibility_mode IS NULL;

COMMIT;

-- ============================================================
-- VERIFICATION
-- ============================================================
-- SELECT column_name, data_type, is_nullable, column_default
-- FROM information_schema.columns
-- WHERE table_schema = 'public' AND table_name = 'quiz_display_settings'
-- ORDER BY ordinal_position;
