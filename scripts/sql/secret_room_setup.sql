-- secret_room_setup.sql
-- Run this script in the Supabase SQL Editor

-- 1. Create the settings table for global academic year passwords
DROP TABLE IF EXISTS public.secret_room_codes CASCADE;
DROP TABLE IF EXISTS public.secret_room_settings CASCADE;

CREATE TABLE IF NOT EXISTS public.secret_room_settings (
    academic_year text PRIMARY KEY,
    access_password text NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Initialize default settings for grades
INSERT INTO public.secret_room_settings (academic_year, access_password)
VALUES 
    ('Grade10', 'adminpass10'),
    ('Grade11', 'adminpass11'),
    ('Grade12', 'adminpass12')
ON CONFLICT (academic_year) DO NOTHING;

-- 2. Create the dynamic access codes table
CREATE TABLE IF NOT EXISTS public.secret_room_codes (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    code text UNIQUE NOT NULL,
    academic_year text REFERENCES public.secret_room_settings(academic_year) ON DELETE CASCADE,
    is_used boolean DEFAULT false NOT NULL,
    used_by_student_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    used_at timestamp with time zone
);

-- Enable RLS
ALTER TABLE public.secret_room_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.secret_room_codes ENABLE ROW LEVEL SECURITY;

-- 3. RLS Policies for secret_room_settings
-- Admins can manage settings
CREATE POLICY "Admins can manage secret_room_settings" ON public.secret_room_settings
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.admins WHERE user_id = auth.uid()
        )
        OR 
        EXISTS (
            SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'super_admin')
        )
    );

-- Everyone can read settings (so we can check passwords in RPCs or client safely)
CREATE POLICY "Everyone can read secret_room_settings" ON public.secret_room_settings
    FOR SELECT
    USING (true);


-- 4. RLS Policies for secret_room_codes
-- Admins can manage codes
CREATE POLICY "Admins can manage secret_room_codes" ON public.secret_room_codes
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.admins WHERE user_id = auth.uid()
        )
        OR 
        EXISTS (
            SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'super_admin')
        )
    );

-- Students can read/update the code they are trying to use
CREATE POLICY "Students can read their used codes" ON public.secret_room_codes
    FOR SELECT
    USING (used_by_student_id = auth.uid() OR is_used = false);

CREATE POLICY "Students can update unused codes to claim them" ON public.secret_room_codes
    FOR UPDATE
    USING (is_used = false)
    WITH CHECK (used_by_student_id = auth.uid() AND is_used = true);


-- 5. RPC Function: Validate and Claim Access Code + Password
CREATE OR REPLACE FUNCTION public.validate_secret_room_access(
    p_academic_year text,
    p_access_code text,
    p_password text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_setting_record record;
    v_code_record record;
    v_result json;
BEGIN
    -- 1. Check Password
    SELECT * INTO v_setting_record
    FROM public.secret_room_settings
    WHERE academic_year = p_academic_year;

    IF NOT FOUND THEN
        RETURN json_build_object('success', false, 'message', 'Academic year not configured.');
    END IF;

    IF v_setting_record.access_password != p_password THEN
        RETURN json_build_object('success', false, 'message', 'Incorrect academic year password.');
    END IF;

    -- 2. Check Access Code
    SELECT * INTO v_code_record
    FROM public.secret_room_codes
    WHERE code = p_access_code AND academic_year = p_academic_year;

    IF NOT FOUND THEN
        RETURN json_build_object('success', false, 'message', 'Invalid access code.');
    END IF;

    IF v_code_record.is_used AND v_code_record.used_by_student_id != auth.uid() THEN
        RETURN json_build_object('success', false, 'message', 'Access code has already been used by someone else.');
    END IF;

    -- 3. Mark Code as Used
    IF NOT v_code_record.is_used THEN
        UPDATE public.secret_room_codes
        SET is_used = true,
            used_by_student_id = auth.uid(),
            used_at = now()
        WHERE id = v_code_record.id;
    END IF;

    -- Success
    RETURN json_build_object('success', true, 'message', 'Access granted.');
END;
$$;
