-- ============================================================
-- Student Ambitions / "مساحتي وطموحي"
--
-- A private personal space where each student writes their big
-- dream, near-term goal, reasons, favorite things, and a quote
-- that motivates them. Strictly owner-only via RLS — no other
-- student (or staff) can read another student's row.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.student_ambitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
    dream_title TEXT,
    target_score_or_goal TEXT,
    why_i_started TEXT,
    favorite_things TEXT[] NOT NULL DEFAULT '{}',
    motivation_quote TEXT,
    is_private BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_student_ambitions_user_id ON public.student_ambitions(user_id);

ALTER TABLE public.student_ambitions ENABLE ROW LEVEL SECURITY;

-- Owner-only access: a student can ONLY ever touch their own row.
-- is_private is kept as an explicit flag for future features, but
-- RLS already guarantees nobody else can read the row at all.
DROP POLICY IF EXISTS "Students manage own ambitions" ON public.student_ambitions;
CREATE POLICY "Students manage own ambitions" ON public.student_ambitions
    FOR ALL TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- Keep updated_at fresh on every write.
CREATE OR REPLACE FUNCTION public.student_ambitions_touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_student_ambitions_updated_at ON public.student_ambitions;
CREATE TRIGGER trg_student_ambitions_updated_at
    BEFORE UPDATE ON public.student_ambitions
    FOR EACH ROW
    EXECUTE FUNCTION public.student_ambitions_touch_updated_at();
