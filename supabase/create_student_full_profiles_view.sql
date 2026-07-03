-- ==========================================
-- Create Student Full Profiles View
-- ==========================================

-- Drop existing view if exists
DROP VIEW IF EXISTS public.student_full_profiles;

-- Create the view joining auth.users with student_profiles
CREATE VIEW public.student_full_profiles AS
SELECT 
    au.id as user_id,
    au.email,
    au.created_at as signup_date,
    au.last_sign_in_at,
    sp.first_name,
    sp.last_name,
    sp.student_phone,
    sp.parent_phone,
    COALESCE(sp.academic_level, au.raw_user_meta_data->>'academic_level') as academic_level,
    sp.secondary_level
FROM auth.users au
LEFT JOIN public.student_profiles sp ON au.id = sp.user_id
ORDER BY au.created_at DESC;

-- Grant permissions
GRANT SELECT ON public.student_full_profiles TO authenticated;

-- ==========================================
-- Verify the view
-- ==========================================
SELECT 
    'View created successfully!' as status,
    (SELECT COUNT(*) FROM public.student_full_profiles) as total_students,
    (SELECT COUNT(*) FROM public.student_full_profiles WHERE student_phone IS NOT NULL) as with_student_phone,
    (SELECT COUNT(*) FROM public.student_full_profiles WHERE parent_phone IS NOT NULL) as with_parent_phone;

-- Show sample data
SELECT 
    user_id,
    email,
    first_name,
    last_name,
    student_phone,
    parent_phone,
    academic_level
FROM public.student_full_profiles 
WHERE student_phone IS NOT NULL OR parent_phone IS NOT NULL
LIMIT 5;
