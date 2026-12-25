-- ============================================================
-- 🔧 SIMPLE FIX: Add missing columns + Create Views
-- ============================================================

-- PART 1: Add missing columns to student_details if not exist
DO $$
BEGIN
    -- Add year column
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'student_details' AND column_name = 'year'
    ) THEN
        ALTER TABLE public.student_details ADD COLUMN year TEXT;
    END IF;
    
    -- Add section column
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'student_details' AND column_name = 'section'
    ) THEN
        ALTER TABLE public.student_details ADD COLUMN section TEXT;
    END IF;
    
    -- Add guardian_id column if not exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'student_details' AND column_name = 'guardian_id'
    ) THEN
        ALTER TABLE public.student_details ADD COLUMN guardian_id UUID;
    END IF;
END $$;

-- PART 2: Create Guardians Table (if not exists)
CREATE TABLE IF NOT EXISTS public.guardians (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    guardian_number TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- PART 3: Add Foreign Key (if not exists)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'student_details_guardian_fkey'
    ) THEN
        ALTER TABLE public.student_details 
        ADD CONSTRAINT student_details_guardian_fkey 
        FOREIGN KEY (guardian_id) REFERENCES public.guardians(id) ON DELETE SET NULL;
    END IF;
EXCEPTION WHEN OTHERS THEN
    -- Ignore errors
END $$;

-- PART 4: Create Simple Admin Students View
CREATE OR REPLACE VIEW public.admin_students_list AS
SELECT 
    sd.user_id,
    sd.student_number,
    p.username,
    p.email,
    p.first_name,
    p.last_name,
    p.full_name,
    p.phone,
    sd.guardian_number,
    g.full_name AS guardian_name,
    g.phone AS guardian_phone,
    p.academic_level,
    p.department,
    sd.year,
    sd.section,
    sd.is_active AS student_active,
    sd.created_at AS registration_date
FROM public.student_details sd
JOIN public.profiles p ON sd.user_id = p.id
LEFT JOIN public.guardians g ON sd.guardian_id = g.id
ORDER BY sd.created_at DESC;

-- PART 5: Enable RLS
ALTER TABLE public.student_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guardians ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any
DROP POLICY IF EXISTS "admin_view_students" ON public.student_details;
DROP POLICY IF EXISTS "admin_manage_students" ON public.student_details;
DROP POLICY IF EXISTS "admin_view_guardians" ON public.guardians;
DROP POLICY IF EXISTS "admin_manage_guardians" ON public.guardians;

-- Create policies
CREATE POLICY "admin_view_students" ON public.student_details
    FOR SELECT TO authenticated 
    USING (auth.uid() IN (SELECT user_id FROM public.admins) OR auth.uid() = user_id);

CREATE POLICY "admin_manage_students" ON public.student_details
    FOR ALL TO authenticated 
    USING (auth.uid() IN (SELECT user_id FROM public.admins));

CREATE POLICY "admin_view_guardians" ON public.guardians
    FOR SELECT TO authenticated 
    USING (auth.uid() IN (SELECT user_id FROM public.admins));

CREATE POLICY "admin_manage_guardians" ON public.guardians
    FOR ALL TO authenticated 
    USING (auth.uid() IN (SELECT user_id FROM public.admins));

-- PART 6: Helper Function
CREATE OR REPLACE FUNCTION public.create_student_profile(
    p_user_id UUID,
    p_student_number TEXT,
    p_guardian_number TEXT,
    p_first_name TEXT,
    p_last_name TEXT,
    p_academic_level TEXT DEFAULT NULL,
    p_year TEXT DEFAULT NULL,
    p_section TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    v_guardian_id UUID;
    v_student_detail_id UUID;
BEGIN
    -- Create guardian if not exists
    SELECT id INTO v_guardian_id FROM public.guardians WHERE guardian_number = p_guardian_number;
    IF v_guardian_id IS NULL THEN
        INSERT INTO public.guardians (guardian_number, full_name, phone)
        VALUES (p_guardian_number, 'Parent of ' || p_first_name, NULL)
        RETURNING id INTO v_guardian_id;
    END IF;
    
    -- Create student
    INSERT INTO public.student_details (
        user_id, student_number, guardian_id, guardian_number, 
        academic_level, year, section
    ) VALUES (
        p_user_id, p_student_number, v_guardian_id, p_guardian_number,
        p_academic_level, p_year, p_section
    )
    RETURNING id INTO v_student_detail_id;
    
    -- Update profile
    UPDATE public.profiles 
    SET first_name = p_first_name,
        last_name = p_last_name,
        full_name = p_first_name || ' ' || p_last_name,
        user_type = 'student',
        updated_at = NOW()
    WHERE id = p_user_id;
    
    RETURN v_student_detail_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- PART 7: Grant Permissions
GRANT SELECT ON public.admin_students_list TO authenticated;
GRANT SELECT ON public.guardians TO authenticated;
GRANT SELECT ON public.student_details TO authenticated;

-- PART 8: Verify
SELECT '✅ FIX COMPLETED!' as status;

SELECT 
    column_name,
    data_type
FROM information_schema.columns 
WHERE table_name = 'student_details'
ORDER BY ordinal_position;

SELECT 
    'Total Students: ' || COUNT(*)::TEXT as info
FROM public.student_details
UNION ALL
SELECT 
    'Total Guardians: ' || COUNT(*)::TEXT 
FROM public.guardians;

