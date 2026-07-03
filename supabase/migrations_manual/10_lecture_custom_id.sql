-- Migration: Add Custom Lecture ID for Lecture Codes
-- Created: April 26, 2026
-- Purpose: Allow admin to set a custom lecture ID that's used for lecture codes

-- ==========================================
-- 1. ADD lecture_code_id TO course_videos
-- ==========================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'course_videos' AND column_name = 'lecture_code_id'
    ) THEN
        ALTER TABLE public.course_videos ADD COLUMN lecture_code_id TEXT UNIQUE;
    END IF;
END $$;

-- Add comment for clarity
COMMENT ON COLUMN public.course_videos.lecture_code_id IS 'Custom lecture ID used for lecture code generation (e.g., LEC-001, UNIT-5-VID-1)';

-- ==========================================
-- 2. UPDATE lecture_codes TABLE
-- ==========================================
-- Add lecture_code_id column to lecture_codes if not exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'lecture_codes' AND column_name = 'lecture_code_id'
    ) THEN
        ALTER TABLE public.lecture_codes ADD COLUMN lecture_code_id TEXT;
    END IF;
END $$;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_lecture_codes_lecture_code_id ON public.lecture_codes(lecture_code_id);

-- ==========================================
-- 3. FUNCTION: Generate codes by lecture_code_id
-- ==========================================
CREATE OR REPLACE FUNCTION public.generate_lecture_codes_by_custom_id(
    p_lecture_code_id TEXT,
    p_created_by UUID
)
RETURNS TABLE(student_id UUID, student_name TEXT, unique_code TEXT) AS $$
DECLARE
    v_video_id UUID;
BEGIN
    -- Find the video by lecture_code_id
    SELECT id INTO v_video_id
    FROM public.course_videos
    WHERE lecture_code_id = p_lecture_code_id;
    
    IF v_video_id IS NULL THEN
        RAISE EXCEPTION 'Lecture with code % not found', p_lecture_code_id;
    END IF;
    
    -- Generate codes using the video UUID (internal)
    RETURN QUERY
    WITH students AS (
        SELECT 
            au.id AS sid,
            COALESCE(p.full_name, p.username, au.email) AS sname
        FROM auth.users au
        JOIN public.profiles p ON au.id = p.id
        WHERE p.user_type = 'student' OR p.user_type IS NULL
    ),
    inserted_codes AS (
        INSERT INTO public.lecture_codes (lecture_id, lecture_code_id, student_id, unique_code, created_by)
        SELECT 
            v_video_id,
            p_lecture_code_id,
            s.sid,
            public.generate_unique_code(),
            p_created_by
        FROM students s
        WHERE NOT EXISTS (
            SELECT 1 FROM public.lecture_codes lc 
            WHERE lc.lecture_id = v_video_id AND lc.student_id = s.sid
        )
        RETURNING lecture_codes.student_id, lecture_codes.unique_code
    )
    SELECT 
        s.sid,
        s.sname,
        ic.unique_code
    FROM students s
    JOIN inserted_codes ic ON s.sid = ic.student_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==========================================
-- 4. FUNCTION: Get codes by lecture_code_id (for admin)
-- ==========================================
CREATE OR REPLACE FUNCTION public.get_lecture_codes_by_custom_id(p_lecture_code_id TEXT)
RETURNS TABLE(
    student_id UUID,
    student_name TEXT,
    student_email TEXT,
    unique_code TEXT,
    is_used BOOLEAN,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ
) AS $$
DECLARE
    v_video_id UUID;
BEGIN
    -- Find the video by lecture_code_id
    SELECT id INTO v_video_id
    FROM public.course_videos
    WHERE lecture_code_id = p_lecture_code_id;
    
    IF v_video_id IS NULL THEN
        RAISE EXCEPTION 'Lecture with code % not found', p_lecture_code_id;
    END IF;
    
    RETURN QUERY
    SELECT 
        lc.student_id,
        COALESCE(p.full_name, p.username, 'Unknown')::TEXT,
        au.email::TEXT,
        lc.unique_code,
        lc.is_used,
        lc.used_at,
        lc.created_at
    FROM public.lecture_codes lc
    JOIN public.profiles p ON lc.student_id = p.id
    JOIN auth.users au ON lc.student_id = au.id
    WHERE lc.lecture_id = v_video_id
    ORDER BY lc.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==========================================
-- 5. FUNCTION: Check if lecture_code_id exists
-- ==========================================
CREATE OR REPLACE FUNCTION public.check_lecture_code_id_exists(p_lecture_code_id TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.course_videos 
        WHERE lecture_code_id = p_lecture_code_id
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==========================================
-- 6. FUNCTION: Get all videos with lecture_code_id
-- ==========================================
CREATE OR REPLACE FUNCTION public.get_videos_with_lecture_codes()
RETURNS TABLE(
    id UUID,
    title TEXT,
    course_id UUID,
    course_title TEXT,
    lecture_code_id TEXT,
    secondary_level TEXT,
    unit_name TEXT,
    created_at TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        cv.id,
        cv.title,
        cv.course_id,
        c.title AS course_title,
        cv.lecture_code_id,
        cv.secondary_level,
        cv.unit_name,
        cv.created_at
    FROM public.course_videos cv
    LEFT JOIN public.courses c ON cv.course_id = c.id
    WHERE cv.lecture_code_id IS NOT NULL
    ORDER BY cv.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==========================================
-- 7. UPDATE EXISTING lecture_codes TO POPULATE lecture_code_id
-- ==========================================
UPDATE public.lecture_codes lc
SET lecture_code_id = cv.lecture_code_id
FROM public.course_videos cv
WHERE lc.lecture_id = cv.id AND cv.lecture_code_id IS NOT NULL;

-- ==========================================
-- VERIFICATION
-- ==========================================
SELECT '✅ LECTURE CUSTOM ID SYSTEM INSTALLED SUCCESSFULLY!' as status;

SELECT 
    'lecture_code_id column in course_videos' as component,
    EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = 'course_videos' AND column_name = 'lecture_code_id'
    ) as exists
UNION ALL
SELECT 
    'generate_lecture_codes_by_custom_id function',
    EXISTS (
        SELECT 1 FROM pg_proc p 
        JOIN pg_namespace n ON p.pronamespace = n.oid 
        WHERE n.nspname = 'public' AND p.proname = 'generate_lecture_codes_by_custom_id'
    )
UNION ALL
SELECT 
    'get_lecture_codes_by_custom_id function',
    EXISTS (
        SELECT 1 FROM pg_proc p 
        JOIN pg_namespace n ON p.pronamespace = n.oid 
        WHERE n.nspname = 'public' AND p.proname = 'get_lecture_codes_by_custom_id'
    );
