-- ============================================================
-- ENSURE ALL TABLES EXIST WITH ADMIN DELETE PERMISSIONS
-- Run this in Supabase SQL Editor
-- ============================================================

-- ============================================
-- 1. COURSES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.courses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    description TEXT,
    price DECIMAL(10, 2) DEFAULT 0,
    instructor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    is_published BOOLEAN DEFAULT false,
    image_url TEXT,
    whatsapp_group_link TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses FORCE ROW LEVEL SECURITY;

-- Admins can delete any course
DROP POLICY IF EXISTS "Only admins can delete courses" ON public.courses;
CREATE POLICY "Only admins can delete courses" ON public.courses
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Admins can manage all courses
DROP POLICY IF EXISTS "Only admins can manage courses" ON public.courses;
CREATE POLICY "Only admins can manage courses" ON public.courses
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- ============================================
-- 2. COURSE VIDEOS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.course_videos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    video_url TEXT NOT NULL,
    language TEXT DEFAULT 'ar' CHECK (language IN ('ar', 'en')),
    duration INTEGER,
    order_index INTEGER DEFAULT 0,
    secondary_level TEXT,
    unit_name TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.course_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_videos FORCE ROW LEVEL SECURITY;

-- Admins can delete any video
DROP POLICY IF EXISTS "Only admins can delete course videos" ON public.course_videos;
CREATE POLICY "Only admins can delete course videos" ON public.course_videos
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Admins can manage all videos
DROP POLICY IF EXISTS "Only admins can manage course videos" ON public.course_videos;
CREATE POLICY "Only admins can manage course videos" ON public.course_videos
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Viewable by course access
DROP POLICY IF EXISTS "Course videos viewable with course" ON public.course_videos;
CREATE POLICY "Course videos viewable with course" ON public.course_videos
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.courses c 
            WHERE c.id = course_videos.course_id 
            AND (c.is_published = true OR c.instructor_id = auth.uid() OR 
                EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()))
        )
    );

-- ============================================
-- 3. COURSE FILES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.course_files (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    file_url TEXT NOT NULL,
    file_type TEXT,
    file_size INTEGER,
    order_index INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.course_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_files FORCE ROW LEVEL SECURITY;

-- Admins can delete any file
DROP POLICY IF EXISTS "Only admins can delete course files" ON public.course_files;
CREATE POLICY "Only admins can delete course files" ON public.course_files
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Admins can manage all files
DROP POLICY IF EXISTS "Only admins can manage course files" ON public.course_files;
CREATE POLICY "Only admins can manage course files" ON public.course_files
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Viewable by course access
DROP POLICY IF EXISTS "Course files viewable with course" ON public.course_files;
CREATE POLICY "Course files viewable with course" ON public.course_files
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.courses c 
            WHERE c.id = course_files.course_id 
            AND (c.is_published = true OR c.instructor_id = auth.uid() OR 
                EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()))
        )
    );

-- ============================================
-- 4. COURSE SUMMARIES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.course_summaries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    order_index INTEGER DEFAULT 0,
    secondary_level TEXT,
    unit_name TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.course_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_summaries FORCE ROW LEVEL SECURITY;

-- Admins can delete any summary
DROP POLICY IF EXISTS "Only admins can delete course summaries" ON public.course_summaries;
CREATE POLICY "Only admins can delete course summaries" ON public.course_summaries
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Admins can manage all summaries
DROP POLICY IF EXISTS "Only admins can manage course summaries" ON public.course_summaries;
CREATE POLICY "Only admins can manage course summaries" ON public.course_summaries
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Viewable by course access
DROP POLICY IF EXISTS "Course summaries viewable with course" ON public.course_summaries;
CREATE POLICY "Course summaries viewable with course" ON public.course_summaries
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.courses c 
            WHERE c.id = course_summaries.course_id 
            AND (c.is_published = true OR c.instructor_id = auth.uid() OR 
                EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()))
        )
    );

-- ============================================
-- 5. UNITS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.units (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    secondary_level TEXT NOT NULL,
    unit_name TEXT NOT NULL,
    unit_number INTEGER,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(secondary_level, unit_name)
);

ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units FORCE ROW LEVEL SECURITY;

-- Admins can delete any unit
DROP POLICY IF EXISTS "Only admins can delete units" ON public.units;
CREATE POLICY "Only admins can delete units" ON public.units
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Admins can manage all units
DROP POLICY IF EXISTS "Only admins can manage units" ON public.units;
CREATE POLICY "Only admins can manage units" ON public.units
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Viewable by everyone
DROP POLICY IF EXISTS "Units are viewable by everyone" ON public.units;
CREATE POLICY "Units are viewable by everyone" ON public.units
    FOR SELECT USING (true);

-- ============================================
-- 6. ENROLLMENTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.enrollments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'rejected')),
    payment_screenshot_url TEXT,
    payment_verified_at TIMESTAMPTZ,
    payment_verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(course_id, user_id)
);

ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enrollments FORCE ROW LEVEL SECURITY;

-- Admins can delete any enrollment
DROP POLICY IF EXISTS "Only admins can delete enrollments" ON public.enrollments;
CREATE POLICY "Only admins can delete enrollments" ON public.enrollments
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Admins can manage all enrollments
DROP POLICY IF EXISTS "Only admins can manage enrollments" ON public.enrollments;
CREATE POLICY "Only admins can manage enrollments" ON public.enrollments
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- ============================================
-- 7. SUMMARIES TABLE (Public summaries)
-- ============================================
CREATE TABLE IF NOT EXISTS public.summaries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    subject TEXT NOT NULL,
    department TEXT,
    year TEXT,
    content TEXT NOT NULL,
    file_url TEXT,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.summaries FORCE ROW LEVEL SECURITY;

-- Admins can delete any summary
DROP POLICY IF EXISTS "Only admins can delete summaries" ON public.summaries;
CREATE POLICY "Only admins can delete summaries" ON public.summaries
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Admins can manage all summaries
DROP POLICY IF EXISTS "Only admins can manage summaries" ON public.summaries;
CREATE POLICY "Only admins can manage summaries" ON public.summaries
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- ============================================
-- 8. QUIZZES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.quizzes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    description TEXT,
    subject TEXT,
    department TEXT,
    year TEXT,
    time_limit INTEGER,
    passing_score INTEGER DEFAULT 70,
    is_published BOOLEAN DEFAULT false,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quizzes FORCE ROW LEVEL SECURITY;

-- Admins can delete any quiz
DROP POLICY IF EXISTS "Only admins can delete quizzes" ON public.quizzes;
CREATE POLICY "Only admins can delete quizzes" ON public.quizzes
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Admins can manage all quizzes
DROP POLICY IF EXISTS "Only admins can manage quizzes" ON public.quizzes;
CREATE POLICY "Only admins can manage quizzes" ON public.quizzes
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- ============================================
-- 9. QUIZ QUESTIONS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.quiz_questions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    quiz_id UUID NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
    question TEXT NOT NULL,
    options JSONB NOT NULL,
    correct_answer INTEGER NOT NULL,
    explanation TEXT,
    order_index INTEGER,
    image_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_questions FORCE ROW LEVEL SECURITY;

-- Admins can delete any question
DROP POLICY IF EXISTS "Only admins can delete quiz questions" ON public.quiz_questions;
CREATE POLICY "Only admins can delete quiz questions" ON public.quiz_questions
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Admins can manage all questions
DROP POLICY IF EXISTS "Only admins can manage quiz questions" ON public.quiz_questions;
CREATE POLICY "Only admins can manage quiz questions" ON public.quiz_questions
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- ============================================
-- 10. NEWS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.news (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    image_url TEXT,
    file_url TEXT,
    category TEXT,
    is_published BOOLEAN DEFAULT false,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.news ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.news FORCE ROW LEVEL SECURITY;

-- Admins can delete any news (admin/super_admin only)
DROP POLICY IF EXISTS "Only admins can delete news" ON public.news;
CREATE POLICY "Only admins can delete news" ON public.news
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid() AND a.role IN ('admin', 'super_admin'))
    );

-- Admins can manage all news (admin/super_admin only)
DROP POLICY IF EXISTS "Only admins can manage news" ON public.news;
CREATE POLICY "Only admins can manage news" ON public.news
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid() AND a.role IN ('admin', 'super_admin'))
    );

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX IF NOT EXISTS idx_courses_instructor_id ON public.courses(instructor_id);
CREATE INDEX IF NOT EXISTS idx_courses_is_published ON public.courses(is_published);
CREATE INDEX IF NOT EXISTS idx_course_videos_course_id ON public.course_videos(course_id);
CREATE INDEX IF NOT EXISTS idx_course_files_course_id ON public.course_files(course_id);
CREATE INDEX IF NOT EXISTS idx_course_summaries_course_id ON public.course_summaries(course_id);
CREATE INDEX IF NOT EXISTS idx_units_secondary_level ON public.units(secondary_level);
CREATE INDEX IF NOT EXISTS idx_enrollments_course_id ON public.enrollments(course_id);
DROP INDEX IF EXISTS idx_enrollments_user_id;
CREATE INDEX IF NOT EXISTS idx_enrollments_student_id ON public.enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_summaries_user_id ON public.summaries(user_id);
CREATE INDEX IF NOT EXISTS idx_quizzes_user_id ON public.quizzes(user_id);

-- ============================================
-- GRANT PERMISSIONS
-- ============================================
GRANT SELECT, INSERT, UPDATE, DELETE ON public.courses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_videos TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_files TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_summaries TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.units TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.enrollments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.summaries TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quizzes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quiz_questions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.news TO authenticated;

-- ============================================
-- VERIFY TABLES EXIST
-- ============================================
SELECT 
    'courses' as table_name, 
    EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'courses') as exists
UNION ALL SELECT 'course_videos', EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'course_videos')
UNION ALL SELECT 'course_files', EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'course_files')
UNION ALL SELECT 'course_summaries', EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'course_summaries')
UNION ALL SELECT 'units', EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'units')
UNION ALL SELECT 'enrollments', EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'enrollments')
UNION ALL SELECT 'summaries', EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'summaries')
UNION ALL SELECT 'quizzes', EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'quizzes')
UNION ALL SELECT 'quiz_questions', EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'quiz_questions')
UNION ALL SELECT 'news', EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'news');

-- ============================================
-- SUCCESS MESSAGE
-- ============================================
SELECT 'All tables and RLS policies created successfully!' as status;
