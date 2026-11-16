-- =====================================================================
-- SELECT-only audit: is there a real instructor population?
-- Answers: how many teacher/instructor roles exist server-side, and how
-- many courses have instructor_id set to a non-admin user — i.e. would
-- migration 101a's is_course_instructor() actually be used?
-- =====================================================================

-- 1) Server-side teacher-ish roles
SELECT 'user_roles' AS source, role, COUNT(*) AS n
FROM public.user_roles
WHERE role ILIKE ANY (ARRAY['%teacher%','%instructor%','%مدرس%'])
GROUP BY role;

SELECT 'admins' AS source, role, COUNT(*) AS n
FROM public.admins GROUP BY role;

-- 2) Courses with instructor_id populated
SELECT
    COUNT(*) FILTER (WHERE instructor_id IS NOT NULL) AS courses_with_instructor,
    COUNT(*) AS total_courses
FROM public.courses;

-- 3) Courses whose instructor is NOT in admins (real external teachers)
SELECT COUNT(DISTINCT c.instructor_id) AS non_admin_instructors
FROM public.courses c
WHERE c.instructor_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = c.instructor_id);

-- 4) Sanity: does courses.instructor_id column exist? (if this errors,
--    101a's is_course_instructor() needs the real column name instead)
SELECT column_name FROM information_schema.columns
WHERE table_schema='public' AND table_name='courses'
  AND column_name ILIKE ANY (ARRAY['%instructor%','%teacher%','%owner%','%created_by%']);
