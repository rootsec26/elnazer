-- ============================================================
-- 🔧 FIXES FOR VIDEO RECOMMENDATIONS ERRORS
-- إصلاح أخطاء الأعمدة المفقودة
-- ============================================================

-- ============================================================
-- 1. إضافة عمود teacher_id لـ student_analytics إذا لم يكن موجوداً
-- ============================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'student_analytics' AND column_name = 'teacher_id'
    ) THEN
        ALTER TABLE public.student_analytics ADD COLUMN teacher_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;
        CREATE INDEX idx_student_analytics_teacher ON public.student_analytics(teacher_id);
    END IF;
END $$;

-- ============================================================
-- 2. إضافة عمود thumbnail_url لـ course_videos إذا لم يكن موجوداً
-- ============================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'course_videos' AND column_name = 'thumbnail_url'
    ) THEN
        ALTER TABLE public.course_videos ADD COLUMN thumbnail_url TEXT;
    END IF;
END $$;

-- ============================================================
-- 3. إضافة عمود difficulty_level لـ course_videos إذا لم يكن موجوداً
-- ============================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'course_videos' AND column_name = 'difficulty_level'
    ) THEN
        ALTER TABLE public.course_videos ADD COLUMN difficulty_level TEXT 
            CHECK (difficulty_level IN ('beginner', 'intermediate', 'advanced'))
            DEFAULT 'intermediate';
    END IF;
END $$;

-- ============================================================
-- 4. إضافة عمود teacher_id لـ student_recommendations إذا لم يكن موجوداً
-- ============================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'student_recommendations' AND column_name = 'teacher_id'
    ) THEN
        ALTER TABLE public.student_recommendations ADD COLUMN teacher_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;
        CREATE INDEX idx_student_recommendations_teacher ON public.student_recommendations(teacher_id);
    END IF;
END $$;

-- ============================================================
-- 5. إعادة إنشاء الـ View بعد إضافة الأعمدة
-- ============================================================
DROP VIEW IF EXISTS public.student_recommendations_enriched CASCADE;

CREATE OR REPLACE VIEW public.student_recommendations_enriched AS
SELECT 
    sr.*,
    cv.title as video_title,
    COALESCE(cv.thumbnail_url, '') as thumbnail_url,
    cv.video_url,
    cv.duration,
    cv.difficulty_level,
    cv.course_id,
    c.title as course_name,
    u.raw_user_meta_data->>'full_name' as student_name
FROM public.student_recommendations sr
LEFT JOIN public.course_videos cv ON sr.video_id = cv.id
LEFT JOIN public.courses c ON cv.course_id = c.id
LEFT JOIN auth.users u ON sr.student_id = u.id;

-- ============================================================
-- 6. إعادة إنشاء View teacher_recommendations_stats مع التحقق
-- ============================================================
DROP VIEW IF EXISTS public.teacher_recommendations_stats CASCADE;

CREATE OR REPLACE VIEW public.teacher_recommendations_stats AS
SELECT 
    sr.teacher_id,
    COUNT(*) as total_recommendations,
    COUNT(*) FILTER (WHERE sr.is_viewed = true) as viewed_count,
    COUNT(*) FILTER (WHERE sr.is_viewed = false) as pending_count,
    COUNT(*) FILTER (WHERE sr.is_helpful = true) as helpful_count,
    COUNT(*) FILTER (WHERE sr.is_helpful = false) as not_helpful_count,
    ROUND(
        COUNT(*) FILTER (WHERE sr.is_viewed = true)::DECIMAL / 
        NULLIF(COUNT(*), 0) * 100, 
        2
    ) as view_rate,
    AVG(sr.match_score)::DECIMAL as avg_match_score
FROM public.student_recommendations sr
GROUP BY sr.teacher_id;

-- ============================================================
-- ✅ الإصلاحات مكتملة
-- ============================================================
