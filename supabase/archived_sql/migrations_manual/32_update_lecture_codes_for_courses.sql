-- Migration: Update lecture code functions to support both course_videos and content_items
-- This fixes the 400 error when generating lecture codes for videos in content_items

-- Drop existing functions to recreate them with fallback logic
DROP FUNCTION IF EXISTS public.generate_lecture_codes_by_custom_id(TEXT, UUID);
DROP FUNCTION IF EXISTS public.generate_lecture_codes(UUID, UUID);
DROP FUNCTION IF EXISTS public.get_lecture_codes_by_custom_id(TEXT);
DROP FUNCTION IF EXISTS public.get_lecture_codes_admin(UUID);

-- ============================================================================
-- generate_lecture_codes_by_custom_id: Now checks course_videos THEN content_items
-- ============================================================================
CREATE OR REPLACE FUNCTION public.generate_lecture_codes_by_custom_id(
    p_lecture_code_id TEXT,
    p_created_by UUID
)
RETURNS TABLE(student_id UUID, student_name TEXT, unique_code TEXT) AS $$
DECLARE
    v_video_id UUID;
BEGIN
    -- First try to find the video in course_videos
    SELECT id INTO v_video_id
    FROM public.course_videos
    WHERE lecture_code_id = p_lecture_code_id;
    
    -- If not found in course_videos, try content_items (unit videos)
    IF v_video_id IS NULL THEN
        SELECT id INTO v_video_id
        FROM public.content_items
        WHERE type = 'video' AND url IS NOT NULL
        AND (title = p_lecture_code_id OR id::TEXT = p_lecture_code_id);
    END IF;
    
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
            encode(gen_random_bytes(6), 'hex')::TEXT,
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

-- ============================================================================
-- generate_lecture_codes: Now checks course_videos THEN content_items
-- ============================================================================
CREATE OR REPLACE FUNCTION public.generate_lecture_codes(
    p_lecture_id UUID,
    p_created_by UUID
)
RETURNS TABLE(student_id UUID, student_name TEXT, unique_code TEXT) AS $$
DECLARE
    v_lecture_code_id TEXT;
BEGIN
    -- Try to find a lecture_code_id from course_videos
    SELECT lecture_code_id INTO v_lecture_code_id
    FROM public.course_videos
    WHERE id = p_lecture_id;
    
    -- If found in course_videos, use the custom ID function
    IF v_lecture_code_id IS NOT NULL THEN
        RETURN QUERY
        SELECT glc.student_id, glc.student_name, glc.unique_code
        FROM public.generate_lecture_codes_by_custom_id(v_lecture_code_id, p_created_by) glc;
        RETURN;
    END IF;
    
    -- Otherwise, generate codes directly for the UUID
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
        INSERT INTO public.lecture_codes (lecture_id, student_id, unique_code, created_by)
        SELECT 
            p_lecture_id,
            s.sid,
            encode(gen_random_bytes(6), 'hex')::TEXT,
            p_created_by
        FROM students s
        WHERE NOT EXISTS (
            SELECT 1 FROM public.lecture_codes lc 
            WHERE lc.lecture_id = p_lecture_id AND lc.student_id = s.sid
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

-- ============================================================================
-- get_lecture_codes_by_custom_id: Now checks course_videos THEN content_items
-- ============================================================================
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
    -- First try to find the video in course_videos
    SELECT id INTO v_video_id
    FROM public.course_videos
    WHERE lecture_code_id = p_lecture_code_id;
    
    -- If not found in course_videos, try content_items
    IF v_video_id IS NULL THEN
        SELECT id INTO v_video_id
        FROM public.content_items
        WHERE type = 'video' AND url IS NOT NULL
        AND (title = p_lecture_code_id OR id::TEXT = p_lecture_code_id);
    END IF;
    
    IF v_video_id IS NULL THEN
        RAISE EXCEPTION 'Lecture with code % not found', p_lecture_code_id;
    END IF;
    
    RETURN QUERY
    SELECT 
        lc.student_id,
        COALESCE(p.full_name, p.username, au.email) AS student_name,
        au.email AS student_email,
        lc.unique_code,
        lc.is_used,
        lc.used_at,
        lc.created_at
    FROM public.lecture_codes lc
    JOIN auth.users au ON lc.student_id = au.id
    JOIN public.profiles p ON au.id = p.id
    WHERE lc.lecture_id = v_video_id OR lc.lecture_code_id = p_lecture_code_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- get_lecture_codes_admin: Now checks course_videos THEN content_items
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_lecture_codes_admin(p_lecture_id UUID)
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
    v_lecture_code_id TEXT;
BEGIN
    -- Try to find a lecture_code_id from course_videos
    SELECT lecture_code_id INTO v_lecture_code_id
    FROM public.course_videos
    WHERE id = p_lecture_id;
    
    -- If found in course_videos, use the custom ID function
    IF v_lecture_code_id IS NOT NULL THEN
        RETURN QUERY
        SELECT glc.student_id, glc.student_name, glc.student_email, glc.unique_code, glc.is_used, glc.used_at, glc.created_at
        FROM public.get_lecture_codes_by_custom_id(v_lecture_code_id) glc;
        RETURN;
    END IF;
    
    -- Otherwise, fetch codes directly for the UUID
    RETURN QUERY
    SELECT 
        lc.student_id,
        COALESCE(p.full_name, p.username, au.email) AS student_name,
        au.email AS student_email,
        lc.unique_code,
        lc.is_used,
        lc.used_at,
        lc.created_at
    FROM public.lecture_codes lc
    JOIN auth.users au ON lc.student_id = au.id
    JOIN public.profiles p ON au.id = p.id
    WHERE lc.lecture_id = p_lecture_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
