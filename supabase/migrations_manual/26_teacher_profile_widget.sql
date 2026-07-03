-- 26_teacher_profile_widget.sql
-- Run this in Supabase SQL Editor

-- 1. Teacher Profile Table (singleton row, key/value style)
CREATE TABLE IF NOT EXISTS public.teacher_profile (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    avatar_url   TEXT,
    hero_line1   TEXT NOT NULL DEFAULT 'Master English',
    hero_line2   TEXT NOT NULL DEFAULT 'with Mr. Mohamed Abdelnaby',
    hero_tagline TEXT NOT NULL DEFAULT 'Select your Secondary Year to start your journey to fluency.',
    updated_at   TIMESTAMPTZ DEFAULT now()
);

-- 2. Enable RLS
ALTER TABLE public.teacher_profile ENABLE ROW LEVEL SECURITY;

-- 3. Everyone can read
CREATE POLICY "Public read teacher_profile"
    ON public.teacher_profile FOR SELECT
    USING (true);

-- 4. Only admins can update
CREATE POLICY "Admins update teacher_profile"
    ON public.teacher_profile FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admins WHERE user_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role IN ('admin', 'super_admin')
        )
    );

-- 5. Seed one default row
INSERT INTO public.teacher_profile (hero_line1, hero_line2, hero_tagline)
VALUES (
    'Master English',
    'with Mr. Mohamed Abdelnaby',
    'Select your Secondary Year to access curated English learning materials and start your journey to fluency.'
)
ON CONFLICT DO NOTHING;

-- 6. Grant privileges
GRANT SELECT ON public.teacher_profile TO anon;
GRANT ALL ON public.teacher_profile TO authenticated;
