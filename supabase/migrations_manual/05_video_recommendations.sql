-- ============================================================
-- 🎬 VIDEO RECOMMENDATIONS SYSTEM
-- نظام توصية الفيديوهات الذكي للطلاب
-- ============================================================

-- ============================================================
-- 1. إضافة عمود topics لجدول course_videos إذا لم يكن موجوداً
-- ============================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'course_videos' AND column_name = 'topics'
    ) THEN
        ALTER TABLE public.course_videos ADD COLUMN topics TEXT[] DEFAULT '{}';
        CREATE INDEX idx_course_videos_topics ON public.course_videos USING GIN(topics);
    END IF;
END $$;

-- ============================================================
-- 2. إضافة عمود difficulty_level لجدول course_videos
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
-- 3. دالة استخراج المواضيع من الأسئلة الخاطئة
-- ============================================================
CREATE OR REPLACE FUNCTION public.extract_weak_topics(
    p_student_id UUID,
    p_quiz_limit INTEGER DEFAULT 3  -- عدد الاختبارات الأخيرة للتحليل
)
RETURNS TABLE (
    topic TEXT,
    error_count INTEGER,
    error_rate DECIMAL,
    total_attempts INTEGER,
    last_failed_at TIMESTAMP
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        qea.topic,
        COUNT(*)::INTEGER as error_count,
        ROUND((COUNT(*)::DECIMAL / NULLIF(
            (SELECT COUNT(*) 
             FROM public.quiz_error_analysis 
             WHERE student_id = p_student_id AND topic = qea.topic), 
            0
        )) * 100, 2) as error_rate,
        (SELECT COUNT(*)::INTEGER 
         FROM public.quiz_error_analysis 
         WHERE student_id = p_student_id AND topic = qea.topic) as total_attempts,
        MAX(qea.created_at) as last_failed_at
    FROM public.quiz_error_analysis qea
    WHERE qea.student_id = p_student_id
        AND qea.is_correct = false
        AND qea.topic IS NOT NULL
        AND qea.created_at >= NOW() - INTERVAL '30 days'  -- آخر 30 يوم
    GROUP BY qea.topic
    HAVING COUNT(*) >= 2  -- على الأقل خطأين في نفس الموضوع
    ORDER BY error_count DESC, error_rate DESC
    LIMIT 10;
END;
$$;

-- ============================================================
-- 4. دالة حساب نسبة تطابق الفيديو مع نقاط الضعف
-- ============================================================
CREATE OR REPLACE FUNCTION public.calculate_video_match_score(
    p_video_id UUID,
    p_weak_topics TEXT[]
)
RETURNS TABLE (
    match_score INTEGER,
    matching_topics TEXT[],
    coverage_rate DECIMAL
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_video_topics TEXT[];
    v_matching TEXT[];
    v_score INTEGER;
    v_coverage DECIMAL;
BEGIN
    -- جلب مواضيع الفيديو
    SELECT topics INTO v_video_topics
    FROM public.course_videos
    WHERE id = p_video_id;
    
    -- إذا لم يكن للفيديو مواضيع
    IF v_video_topics IS NULL OR array_length(v_video_topics, 1) IS NULL THEN
        RETURN QUERY SELECT 0, ARRAY[]::TEXT[], 0.0::DECIMAL;
        RETURN;
    END IF;
    
    -- حساب المواضيع المتطابقة
    SELECT ARRAY_AGG(t), COUNT(*) INTO v_matching
    FROM UNNEST(v_video_topics) t
    WHERE t = ANY(p_weak_topics);
    
    -- حساب النتيجة
    IF v_matching IS NULL THEN
        v_matching := ARRAY[]::TEXT[];
    END IF;
    
    v_score := ROUND(
        (array_length(v_matching, 1)::DECIMAL / array_length(p_weak_topics, 1)) * 100
    )::INTEGER;
    
    v_coverage := ROUND(
        (array_length(v_matching, 1)::DECIMAL / array_length(v_video_topics, 1)) * 100,
        2
    );
    
    RETURN QUERY SELECT v_score, v_matching, v_coverage;
END;
$$;

-- ============================================================
-- 5. دالة توليد توصيات الفيديوهات
-- ============================================================
CREATE OR REPLACE FUNCTION public.generate_video_recommendations(
    p_student_id UUID,
    p_teacher_id UUID DEFAULT NULL,
    p_max_recommendations INTEGER DEFAULT 5
)
RETURNS TABLE (
    video_id UUID,
    video_title TEXT,
    video_thumbnail TEXT,
    match_score INTEGER,
    matching_topics TEXT[],
    target_weakness TEXT,
    reason TEXT,
    estimated_minutes INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_weak_topics TEXT[];
    v_topic RECORD;
    v_recommendation RECORD;
    v_count INTEGER := 0;
BEGIN
    -- جلب مواضيع الضعف للطالب
    SELECT ARRAY_AGG(topic) INTO v_weak_topics
    FROM public.extract_weak_topics(p_student_id, 3);
    
    -- إذا لم يكن هناك مواضيع ضعف
    IF v_weak_topics IS NULL OR array_length(v_weak_topics, 1) IS NULL THEN
        RETURN;
    END IF;
    
    -- البحث عن فيديوهات مطابقة
    FOR v_recommendation IN
        SELECT 
            cv.id,
            cv.title,
            cv.thumbnail_url,
            (public.calculate_video_match_score(cv.id, v_weak_topics)).match_score,
            (public.calculate_video_match_score(cv.id, v_weak_topics)).matching_topics,
            cv.topics,
            cv.duration
        FROM public.course_videos cv
        WHERE cv.topics && v_weak_topics  -- أي تداخل
            AND cv.is_published = true
            AND NOT EXISTS (
                -- لا نوصي بفيديو شاهده الطالب بالفعل
                SELECT 1 FROM public.student_recommendations sr
                WHERE sr.video_id = cv.id 
                    AND sr.student_id = p_student_id
                    AND sr.is_viewed = true
            )
        ORDER BY 4 DESC  -- ترتيب حسب match_score
        LIMIT p_max_recommendations * 2  -- نجلب ضعف العدد للفلترة
    LOOP
        -- اختيار أول موضوع ضعف متطابق
        SELECT t INTO v_topic
        FROM UNNEST(v_recommendation.matching_topics) t
        LIMIT 1;
        
        -- إنشاء سبب التوصية
        RETURN QUERY SELECT
            v_recommendation.id,
            v_recommendation.title,
            v_recommendation.thumbnail_url,
            v_recommendation.match_score,
            v_recommendation.matching_topics,
            v_topic,
            format(
                'يغطي %s من %s نقاط الضعف في آخر اختباراتك',
                array_length(v_recommendation.matching_topics, 1),
                array_length(v_weak_topics, 1)
            ),
            LEAST(v_recommendation.duration / 60, 15)::INTEGER;  -- max 15 minutes
        
        v_count := v_count + 1;
        EXIT WHEN v_count >= p_max_recommendations;
    END LOOP;
END;
$$;

-- ============================================================
-- 6. دالة حفظ التوصيات في الجدول
-- ============================================================
CREATE OR REPLACE FUNCTION public.save_video_recommendations(
    p_student_id UUID,
    p_teacher_id UUID DEFAULT NULL,
    p_recommended_by TEXT DEFAULT 'system'
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_rec RECORD;
    v_saved_count INTEGER := 0;
    v_expiry_date TIMESTAMP;
BEGIN
    -- تاريخ انتهاء التوصية (أسبوع من الآن)
    v_expiry_date := NOW() + INTERVAL '7 days';
    
    -- توليد وحفظ التوصيات
    FOR v_rec IN SELECT * FROM public.generate_video_recommendations(p_student_id, p_teacher_id)
    LOOP
        INSERT INTO public.student_recommendations (
            student_id,
            video_id,
            teacher_id,
            reason,
            match_score,
            target_weakness,
            recommended_by,
            priority,
            expires_at
        ) VALUES (
            p_student_id,
            v_rec.video_id,
            p_teacher_id,
            v_rec.reason,
            v_rec.match_score,
            v_rec.target_weakness,
            p_recommended_by,
            v_rec.match_score,  -- الأولوية = نسبة التطابق
            v_expiry_date
        )
        ON CONFLICT (student_id, video_id) DO UPDATE SET
            reason = EXCLUDED.reason,
            match_score = EXCLUDED.match_score,
            target_weakness = EXCLUDED.target_weakness,
            priority = EXCLUDED.match_score,
            expires_at = v_expiry_date,
            created_at = NOW();
        
        v_saved_count := v_saved_count + 1;
    END LOOP;
    
    RETURN v_saved_count;
END;
$$;

-- ============================================================
-- 7. دالة توليد توصيات لجميع طلاب مدرس
-- ============================================================
CREATE OR REPLACE FUNCTION public.generate_recommendations_for_teacher_students(
    p_teacher_id UUID
)
RETURNS TABLE (
    student_id UUID,
    student_name TEXT,
    recommendations_count INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_student RECORD;
    v_count INTEGER;
BEGIN
    FOR v_student IN 
        SELECT 
            sa.student_id,
            u.raw_user_meta_data->>'full_name' as student_name
        FROM public.student_analytics sa
        JOIN auth.users u ON sa.student_id = u.id
        WHERE sa.teacher_id = p_teacher_id
            AND sa.is_monitored = true
            AND sa.risk_level IN ('medium', 'high')  -- فقط الطلاب عالي الخطر
    LOOP
        v_count := public.save_video_recommendations(
            v_student.student_id, 
            p_teacher_id,
            'system'
        );
        
        RETURN QUERY SELECT 
            v_student.student_id,
            v_student.student_name,
            v_count;
    END LOOP;
END;
$$;

-- ============================================================
-- 8. View: توصيات الطالب مع بيانات الفيديو الكاملة
-- ============================================================
DROP VIEW IF EXISTS public.student_recommendations_enriched CASCADE;
CREATE OR REPLACE VIEW public.student_recommendations_enriched AS
SELECT 
    sr.*,
    cv.title as video_title,
    cv.thumbnail_url,
    cv.duration,
    cv.difficulty_level,
    cv.course_id,
    c.title as course_name,
    u.raw_user_meta_data->>'full_name' as student_name
FROM public.student_recommendations sr
JOIN public.course_videos cv ON sr.video_id = cv.id
JOIN public.courses c ON cv.course_id = c.id
JOIN auth.users u ON sr.student_id = u.id;

-- ============================================================
-- 9. View: إحصائيات التوصيات للمدرس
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
-- 10. دالة مسح التوصيات المنتهية الصلاحية
-- ============================================================
CREATE OR REPLACE FUNCTION public.cleanup_expired_recommendations()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_deleted INTEGER;
BEGIN
    -- نحذف فقط التي لم يشاهدها الطالب
    DELETE FROM public.student_recommendations
    WHERE expires_at < NOW()
        AND is_viewed = false;
    
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    
    RETURN v_deleted;
END;
$$;

-- ============================================================
-- 11. دالة إعادة توليد التوصيات بعد اختبار جديد
-- ============================================================
CREATE OR REPLACE FUNCTION public.trigger_recommendations_after_quiz()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_saved INTEGER;
    v_teacher_id UUID;
BEGIN
    -- جلب teacher_id من تحليلات الطالب
    SELECT teacher_id INTO v_teacher_id
    FROM public.student_analytics
    WHERE student_id = NEW.student_id;
    
    -- توليد توصيات جديدة
    v_saved := public.save_video_recommendations(
        NEW.student_id,
        v_teacher_id,
        'system'
    );
    
    -- تسجيل في السجلات
    IF v_saved > 0 THEN
        RAISE NOTICE 'Generated % recommendations for student %', v_saved, NEW.student_id;
    END IF;
    
    RETURN NEW;
END;
$$;

-- تفعيل المحفز (اختياري - يمكن تفعيله لاحقاً)
-- DROP TRIGGER IF EXISTS auto_generate_recommendations ON public.quiz_attempts;
-- CREATE TRIGGER auto_generate_recommendations
--     AFTER INSERT ON public.quiz_attempts
--     FOR EACH ROW
--     EXECUTE FUNCTION public.trigger_recommendations_after_quiz();

-- ============================================================
-- 12. دالة تقييم فعالية التوصيات (Feedback Analysis)
-- ============================================================
CREATE OR REPLACE FUNCTION public.analyze_recommendation_effectiveness(
    p_teacher_id UUID DEFAULT NULL
)
RETURNS TABLE (
    total_recommendations BIGINT,
    viewed_count BIGINT,
    helpful_count BIGINT,
    avg_match_score DECIMAL,
    effectiveness_rate DECIMAL  -- نسبة الفعالية
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COUNT(*)::BIGINT as total,
        COUNT(*) FILTER (WHERE is_viewed = true)::BIGINT as viewed,
        COUNT(*) FILTER (WHERE is_helpful = true)::BIGINT as helpful,
        ROUND(AVG(match_score), 2) as avg_score,
        ROUND(
            COUNT(*) FILTER (WHERE is_helpful = true)::DECIMAL / 
            NULLIF(COUNT(*) FILTER (WHERE is_viewed = true), 0) * 100,
            2
        ) as effectiveness
    FROM public.student_recommendations
    WHERE (p_teacher_id IS NULL OR teacher_id = p_teacher_id);
END;
$$;

-- ============================================================
-- 13. دالة الحصول على "الفيديو الأكثر فعالية"
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_most_effective_videos(
    p_teacher_id UUID DEFAULT NULL,
    p_limit INTEGER DEFAULT 10
)
RETURNS TABLE (
    video_id UUID,
    video_title TEXT,
    total_recommendations BIGINT,
    view_count BIGINT,
    helpful_count BIGINT,
    effectiveness_score DECIMAL
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        sr.video_id,
        MAX(cv.title) as video_title,
        COUNT(*)::BIGINT as total_rec,
        COUNT(*) FILTER (WHERE sr.is_viewed = true)::BIGINT as views,
        COUNT(*) FILTER (WHERE sr.is_helpful = true)::BIGINT as helpful,
        ROUND(
            COUNT(*) FILTER (WHERE sr.is_helpful = true)::DECIMAL / 
            NULLIF(COUNT(*), 0) * 100,
            2
        ) as effectiveness
    FROM public.student_recommendations sr
    JOIN public.course_videos cv ON sr.video_id = cv.id
    WHERE (p_teacher_id IS NULL OR sr.teacher_id = p_teacher_id)
    GROUP BY sr.video_id
    HAVING COUNT(*) >= 3  -- على الأقل 3 توصيات للإحصائية
    ORDER BY effectiveness DESC
    LIMIT p_limit;
END;
$$;

-- ============================================================
-- ✅ نظام توصية الفيديوهات مكتمل
-- ============================================================
