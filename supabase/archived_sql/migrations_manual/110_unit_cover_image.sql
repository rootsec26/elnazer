-- ============================================
-- Unit & quiz cover images
-- units.image_url  -> cover image shown on unit cards
-- quizzes.image_url / content_items.image_url already exist
--   (migration 59) — this migration only adds DB-level
--   https-only validation for all three.
-- Run this in Supabase SQL Editor.
-- ============================================

ALTER TABLE public.units
  ADD COLUMN IF NOT EXISTS image_url TEXT;

COMMENT ON COLUMN public.units.image_url IS 'Optional cover image URL (https only) shown on the unit card';

-- Enforce https-only URLs at the database level. NOT VALID keeps the
-- migration safe if legacy rows contain non-https values; new writes are
-- still checked.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'units_image_url_https'
  ) THEN
    ALTER TABLE public.units
      ADD CONSTRAINT units_image_url_https
      CHECK (image_url IS NULL OR image_url ~* '^https://') NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'quizzes_image_url_https'
  ) THEN
    ALTER TABLE public.quizzes
      ADD CONSTRAINT quizzes_image_url_https
      CHECK (image_url IS NULL OR image_url ~* '^https://') NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'content_items_image_url_https'
  ) THEN
    ALTER TABLE public.content_items
      ADD CONSTRAINT content_items_image_url_https
      CHECK (image_url IS NULL OR image_url ~* '^https://') NOT VALID;
  END IF;
END $$;

-- Rollback:
--   ALTER TABLE public.units DROP CONSTRAINT IF EXISTS units_image_url_https;
--   ALTER TABLE public.quizzes DROP CONSTRAINT IF EXISTS quizzes_image_url_https;
--   ALTER TABLE public.content_items DROP CONSTRAINT IF EXISTS content_items_image_url_https;
--   ALTER TABLE public.units DROP COLUMN IF EXISTS image_url;
