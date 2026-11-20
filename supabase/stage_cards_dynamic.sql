-- Dynamic Stage Cards migration
-- Allows admins to CREATE and DELETE stage cards (e.g. "مراجعة نهائية")
-- without code changes. Run ONCE in the Supabase SQL Editor.
--
-- Notes:
-- * `id` is the immutable slug/link key (e.g. "final-review"). It must be
--   lowercase english letters/numbers/dashes and is never changed after
--   creation, so renaming the stage never breaks links or content.
-- * Every stage card acts as an academic "system" with a single implicit
--   grade ("1"). Content is linked through units.system / units.secondary_level
--   (secondary_level stores the slug for dynamic stages).
-- * When a new stage is created the app also inserts a `grades` row named
--   after the slug so quizzes can target it.

BEGIN;

-- ============================================
-- 1. DELETE policy (SELECT/INSERT/UPDATE already exist in stage_cards.sql)
-- ============================================
DROP POLICY IF EXISTS "Admins can delete stage cards" ON public.stage_cards;
CREATE POLICY "Admins can delete stage cards"
  ON public.stage_cards
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.admins
      WHERE admins.user_id = auth.uid()
    )
  );

-- ============================================
-- 2. Slug format guard (keeps ids URL-safe & english)
--    Existing ids (preparatory / baccalaureate / general / azhari) already
--    satisfy this pattern, so the constraint is safe to add.
-- ============================================
ALTER TABLE public.stage_cards
  DROP CONSTRAINT IF EXISTS stage_cards_id_slug_format;
ALTER TABLE public.stage_cards
  ADD CONSTRAINT stage_cards_id_slug_format
  CHECK (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

COMMIT;
