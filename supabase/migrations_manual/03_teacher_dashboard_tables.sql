-- ============================================================
-- 🎓 TEACHER DASHBOARD TABLES - المرحلة 1
-- جداول تحليلات الأداء + التنبيهات + توصيات الفيديوهات
-- ============================================================

-- ============================================================
-- 1. جدول تنبيهات المدرس (Teacher Alerts)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.teacher_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('grade_drop', 'inactivity', 'quiz_failure', 'no_improvement', 'assignment_missing', 'risk_level_change')),
    message TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
    suggested_action TEXT,
    related_quiz_id UUID REFERENCES public.quizzes(id) ON DELETE SET NULL,
    related_subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
    is_read BOOLEAN DEFAULT false,
    is_dismissed BOOLEAN DEFAULT false,
    metadata JSONB DEFAULT '{}', -- بيانات إضافية (مثل نسبة الانخفاض)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    read_at TIMESTAMP WITH TIME ZONE
);

-- Indexes للأداء
CREATE INDEX IF NOT EXISTS idx_teacher_alerts_teacher_id ON public.teacher_alerts(teacher_id);
CREATE INDEX IF NOT EXISTS idx_teacher_alerts_teacher_read ON public.teacher_alerts(teacher_id, is_read) WHERE is_read = false;
CREATE INDEX IF NOT EXISTS idx_teacher_alerts_student ON public.teacher_alerts(student_id);
CREATE INDEX IF NOT EXISTS idx_teacher_alerts_severity ON public.teacher_alerts(severity) WHERE severity IN ('warning', 'critical');
CREATE INDEX IF NOT EXISTS idx_teacher_alerts_created ON public.teacher_alerts(created_at DESC);

-- ============================================================
-- 2. جدول تحليلات أداء الطلاب (Student Analytics)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.student_analytics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    teacher_id UUID REFERENCES auth.users(id) ON DELETE SET NULL, -- المدرس المسؤول
    
    -- درجات الأداء
    overall_grade DECIMAL(5,2) CHECK (overall_grade >= 0 AND overall_grade <= 100),
    previous_grade DECIMAL(5,2),
    trend_direction TEXT CHECK (trend_direction IN ('up', 'down', 'stable')),
    trend_percentage DECIMAL(5,2), -- نسبة التغيير
    
    -- مؤشر الخطر
    risk_score INTEGER CHECK (risk_score >= 0 AND risk_score <= 100),
    risk_level TEXT CHECK (risk_level IN ('low', 'medium', 'high')),
    
    -- المواضيع
    weak_topics JSONB DEFAULT '[]',
    strong_topics JSONB DEFAULT '[]',
    
    -- النشاط
    last_active_at TIMESTAMP WITH TIME ZONE,
    days_since_active INTEGER DEFAULT 0,
    total_quizzes_taken INTEGER DEFAULT 0,
    total_assignments_completed INTEGER DEFAULT 0,
    
    -- التنبؤ
    predicted_final_grade DECIMAL(5,2),
    prediction_confidence INTEGER CHECK (prediction_confidence >= 0 AND prediction_confidence <= 100),
    
    -- إعدادات
    is_monitored BOOLEAN DEFAULT true, -- هل المدرس يتابع هذا الطالب؟
    notes TEXT, -- ملاحظات المدرس
    
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- مفتاح فريد: طالب واحد = سجل تحليل واحد
    UNIQUE(student_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_student_analytics_student ON public.student_analytics(student_id);
CREATE INDEX IF NOT EXISTS idx_student_analytics_teacher ON public.student_analytics(teacher_id);
CREATE INDEX IF NOT EXISTS idx_student_analytics_risk ON public.student_analytics(risk_level) WHERE risk_level IN ('medium', 'high');
CREATE INDEX IF NOT EXISTS idx_student_analytics_trend ON public.student_analytics(trend_direction, trend_percentage) WHERE trend_direction = 'down';
CREATE INDEX IF NOT EXISTS idx_student_analytics_overall_grade ON public.student_analytics(overall_grade DESC);

-- ============================================================
-- 3. جدول توصيات الفيديوهات للطلاب (Student Video Recommendations)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.student_recommendations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    video_id UUID NOT NULL REFERENCES public.course_videos(id) ON DELETE CASCADE,
    teacher_id UUID REFERENCES auth.users(id) ON DELETE SET NULL, -- من أوصى
    
    -- معلومات التوصية
    reason TEXT NOT NULL,
    match_score INTEGER NOT NULL CHECK (match_score >= 0 AND match_score <= 100),
    target_weakness TEXT, -- نقطة الضعف المستهدفة
    recommended_by TEXT CHECK (recommended_by IN ('ai', 'teacher', 'system')), -- من أنشأ التوصية
    
    -- الحالة
    is_viewed BOOLEAN DEFAULT false,
    viewed_at TIMESTAMP WITH TIME ZONE,
    is_helpful BOOLEAN, -- تقييم الطالب
    helpful_feedback TEXT, -- تعليق الطالب
    
    -- متابعة المدرس
    teacher_notes TEXT,
    priority INTEGER DEFAULT 0, -- أولوية المشاهدة
    
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE, -- صلاحية التوصية
    
    UNIQUE(student_id, video_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_student_recommendations_student ON public.student_recommendations(student_id);
CREATE INDEX IF NOT EXISTS idx_student_recommendations_video ON public.student_recommendations(video_id);
CREATE INDEX IF NOT EXISTS idx_student_recommendations_unviewed ON public.student_recommendations(student_id, is_viewed) WHERE is_viewed = false;
CREATE INDEX IF NOT EXISTS idx_student_recommendations_match ON public.student_recommendations(match_score DESC);

-- ============================================================
-- 4. جدول تتبع أخطاء الاختبارات (Quiz Error Analysis)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.quiz_error_analysis (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    quiz_id UUID NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
    question_id UUID NOT NULL REFERENCES public.quiz_questions(id) ON DELETE CASCADE,
    
    -- المعلومات
    student_answer TEXT,
    correct_answer TEXT,
    is_correct BOOLEAN NOT NULL,
    
    -- تحليل الخطأ
    topic TEXT, -- الموضوع
    subtopic TEXT, -- الموضوع الفرعي
    error_type TEXT CHECK (error_type IN ('conceptual', 'careless', 'misunderstanding', 'time_pressure', 'other')),
    difficulty_level TEXT CHECK (difficulty_level IN ('easy', 'medium', 'hard')),
    
    -- للتوصية
    recommended_video_ids UUID[] DEFAULT '{}',
    recommended_exercise_ids UUID[] DEFAULT '{}',
    
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_quiz_error_analysis_student ON public.quiz_error_analysis(student_id);
CREATE INDEX IF NOT EXISTS idx_quiz_error_analysis_incorrect ON public.quiz_error_analysis(student_id, is_correct) WHERE is_correct = false;
CREATE INDEX IF NOT EXISTS idx_quiz_error_analysis_topic ON public.quiz_error_analysis(topic, subtopic);

-- ============================================================
-- 5. RLS POLICIES - سياسات الأمان
-- ============================================================

-- Enable RLS
ALTER TABLE public.teacher_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_error_analysis ENABLE ROW LEVEL SECURITY;

-- Force RLS
ALTER TABLE public.teacher_alerts FORCE ROW LEVEL SECURITY;
ALTER TABLE public.student_analytics FORCE ROW LEVEL SECURITY;
ALTER TABLE public.student_recommendations FORCE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_error_analysis FORCE ROW LEVEL SECURITY;

-- ============================================
-- RLS: Teacher Alerts
-- ============================================

-- المدرس يشوف تنبيهاته فقط
CREATE POLICY "Teachers can view their own alerts" ON public.teacher_alerts
    FOR SELECT USING (teacher_id = auth.uid());

-- المدرس يحدث تنبيهاته
CREATE POLICY "Teachers can update their own alerts" ON public.teacher_alerts
    FOR UPDATE USING (teacher_id = auth.uid())
    WITH CHECK (teacher_id = auth.uid());

-- النظام/الـ Edge Function يضيف تنبيهات
CREATE POLICY "System can insert alerts" ON public.teacher_alerts
    FOR INSERT WITH CHECK (true);

-- المدرس يحذف تنبيهاته
CREATE POLICY "Teachers can delete their own alerts" ON public.teacher_alerts
    FOR DELETE USING (teacher_id = auth.uid());

-- ============================================
-- RLS: Student Analytics
-- ============================================

-- المدرس يشوف تحليلات طلابه
CREATE POLICY "Teachers can view their students analytics" ON public.student_analytics
    FOR SELECT USING (
        teacher_id = auth.uid() OR
        EXISTS (
            SELECT 1 FROM public.admins WHERE user_id = auth.uid()
        )
    );

-- المدرس يحدث تحليلات طلابه
CREATE POLICY "Teachers can update their students analytics" ON public.student_analytics
    FOR UPDATE USING (teacher_id = auth.uid())
    WITH CHECK (teacher_id = auth.uid());

-- النظام/Edge Function يضيف/يحدث
CREATE POLICY "System can insert analytics" ON public.student_analytics
    FOR INSERT WITH CHECK (true);

-- الطالب يشوف تحليلاته الخاصة
CREATE POLICY "Students can view their own analytics" ON public.student_analytics
    FOR SELECT USING (student_id = auth.uid());

-- ============================================
-- RLS: Student Recommendations
-- ============================================

-- الطالب يشوف توصياته
CREATE POLICY "Students can view their recommendations" ON public.student_recommendations
    FOR SELECT USING (student_id = auth.uid());

-- الطالب يحدث حالة المشاهدة والتقييم
CREATE POLICY "Students can update their recommendations" ON public.student_recommendations
    FOR UPDATE USING (student_id = auth.uid())
    WITH CHECK (student_id = auth.uid());

-- المدرس يشوف توصيات طلابه
CREATE POLICY "Teachers can view their students recommendations" ON public.student_recommendations
    FOR SELECT USING (
        teacher_id = auth.uid() OR
        EXISTS (
            SELECT 1 FROM public.admins WHERE user_id = auth.uid()
        )
    );

-- المدرس يضيف توصيات يدوية
CREATE POLICY "Teachers can insert recommendations" ON public.student_recommendations
    FOR INSERT WITH CHECK (
        teacher_id = auth.uid() OR
        EXISTS (
            SELECT 1 FROM public.admins WHERE user_id = auth.uid()
        )
    );

-- ============================================
-- RLS: Quiz Error Analysis
-- ============================================

-- الطالب يشوف تحليل أخطائه
CREATE POLICY "Students can view their error analysis" ON public.quiz_error_analysis
    FOR SELECT USING (student_id = auth.uid());

-- المدرس يشوف تحليل أخطاء طلابه
CREATE POLICY "Teachers can view their students error analysis" ON public.quiz_error_analysis
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.student_analytics sa 
            WHERE sa.student_id = quiz_error_analysis.student_id 
            AND sa.teacher_id = auth.uid()
        ) OR
        EXISTS (
            SELECT 1 FROM public.admins WHERE user_id = auth.uid()
        )
    );

-- النظام يضيف تحليل
CREATE POLICY "System can insert error analysis" ON public.quiz_error_analysis
    FOR INSERT WITH CHECK (true);

-- ============================================================
-- 6. FUNCTIONS - دوال مساعدة
-- ============================================================

-- ============================================
-- دالة حساب Risk Score
-- ============================================
CREATE OR REPLACE FUNCTION public.calculate_risk_score(
    p_grade_trend DECIMAL,
    p_days_inactive INTEGER,
    p_incomplete_rate DECIMAL,
    p_quiz_failure_rate DECIMAL
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_score INTEGER := 0;
    v_grade_weight CONSTANT DECIMAL := 0.4;
    v_inactive_weight CONSTANT DECIMAL := 0.3;
    v_incomplete_weight CONSTANT DECIMAL := 0.2;
    v_failure_weight CONSTANT DECIMAL := 0.1;
BEGIN
    -- انخفاض الدرجات (0-40)
    v_score := v_score + LEAST(ROUND(p_grade_trend * v_grade_weight), 40);
    
    -- قلة النشاط (0-30) - max after 7 days
    v_score := v_score + LEAST(ROUND((p_days_inactive / 7.0) * 100 * v_inactive_weight), 30);
    
    -- واجبات غير منجزة (0-20)
    v_score := v_score + LEAST(ROUND(p_incomplete_rate * v_incomplete_weight), 20);
    
    -- نسبة رسوب الاختبارات (0-10)
    v_score := v_score + LEAST(ROUND(p_quiz_failure_rate * v_failure_weight), 10);
    
    RETURN LEAST(v_score, 100);
END;
$$;

-- ============================================
-- دالة تحديد مستوى الخطر
-- ============================================
CREATE OR REPLACE FUNCTION public.get_risk_level(p_score INTEGER)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    IF p_score < 30 THEN
        RETURN 'low';
    ELSIF p_score < 60 THEN
        RETURN 'medium';
    ELSE
        RETURN 'high';
    END IF;
END;
$$;

-- ============================================
-- دالة إنشاء تنبيه تلقائي
-- ============================================
CREATE OR REPLACE FUNCTION public.create_teacher_alert(
    p_teacher_id UUID,
    p_student_id UUID,
    p_type TEXT,
    p_message TEXT,
    p_severity TEXT,
    p_suggested_action TEXT DEFAULT NULL,
    p_metadata JSONB DEFAULT '{}'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_alert_id UUID;
BEGIN
    INSERT INTO public.teacher_alerts (
        teacher_id, student_id, type, message, severity,
        suggested_action, metadata
    ) VALUES (
        p_teacher_id, p_student_id, p_type, p_message, p_severity,
        p_suggested_action, p_metadata
    )
    RETURNING id INTO v_alert_id;
    
    RETURN v_alert_id;
END;
$$;

-- ============================================
-- دالة تحديث تحليلات الطالب (تُستدعى بعد كل اختبار)
-- ============================================
CREATE OR REPLACE FUNCTION public.update_student_analytics(
    p_student_id UUID,
    p_teacher_id UUID DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_overall_grade DECIMAL;
    v_previous_grade DECIMAL;
    v_total_quizzes INTEGER;
    v_failed_quizzes INTEGER;
    v_days_inactive INTEGER;
    v_risk_score INTEGER;
    v_risk_level TEXT;
    v_trend_direction TEXT;
    v_trend_percentage DECIMAL;
BEGIN
    -- حساب الدرجة الحالية (متوسط آخر 5 اختبارات)
    SELECT 
        AVG(score) FILTER (WHERE rn <= 5),
        AVG(score) FILTER (WHERE rn > 1 AND rn <= 6),
        COUNT(*),
        COUNT(*) FILTER (WHERE score < 60)
    INTO v_overall_grade, v_previous_grade, v_total_quizzes, v_failed_quizzes
    FROM (
        SELECT score, ROW_NUMBER() OVER (ORDER BY created_at DESC) as rn
        FROM public.quiz_attempts
        WHERE student_id = p_student_id
    ) ranked;
    
    -- حساب الاتجاه
    IF v_previous_grade IS NOT NULL THEN
        v_trend_percentage := ((v_overall_grade - v_previous_grade) / v_previous_grade) * 100;
        
        IF v_trend_percentage > 5 THEN
            v_trend_direction := 'up';
        ELSIF v_trend_percentage < -5 THEN
            v_trend_direction := 'down';
        ELSE
            v_trend_direction := 'stable';
        END IF;
    ELSE
        v_trend_direction := 'stable';
        v_trend_percentage := 0;
    END IF;
    
    -- حساب قلة النشاط
    SELECT EXTRACT(DAY FROM NOW() - MAX(last_active_at))::INTEGER
    INTO v_days_inactive
    FROM public.student_analytics
    WHERE student_id = p_student_id;
    
    -- حساب Risk Score
    v_risk_score := public.calculate_risk_score(
        ABS(LEAST(v_trend_percentage, 0)), -- فقط الانخفاض
        COALESCE(v_days_inactive, 0),
        0, -- TODO: incomplete rate
        CASE WHEN v_total_quizzes > 0 
            THEN (v_failed_quizzes::DECIMAL / v_total_quizzes) * 100 
            ELSE 0 
        END
    );
    
    v_risk_level := public.get_risk_level(v_risk_score);
    
    -- إدراج أو تحديث
    INSERT INTO public.student_analytics (
        student_id, teacher_id, overall_grade, previous_grade,
        trend_direction, trend_percentage, risk_score, risk_level,
        total_quizzes_taken, last_active_at, updated_at
    ) VALUES (
        p_student_id, p_teacher_id, v_overall_grade, v_previous_grade,
        v_trend_direction, v_trend_percentage, v_risk_score, v_risk_level,
        v_total_quizzes, NOW(), NOW()
    )
    ON CONFLICT (student_id) DO UPDATE SET
        teacher_id = COALESCE(EXCLUDED.teacher_id, public.student_analytics.teacher_id),
        overall_grade = EXCLUDED.overall_grade,
        previous_grade = EXCLUDED.previous_grade,
        trend_direction = EXCLUDED.trend_direction,
        trend_percentage = EXCLUDED.trend_percentage,
        risk_score = EXCLUDED.risk_score,
        risk_level = EXCLUDED.risk_level,
        total_quizzes_taken = EXCLUDED.total_quizzes_taken,
        last_active_at = NOW(),
        updated_at = NOW();
END;
$$;

-- ============================================================
-- 7. TRIGGERS - محفزات تلقائية
-- ============================================================

-- محفز: تحديث التحليلات بعد كل اختبار
CREATE OR REPLACE FUNCTION public.trigger_update_analytics_on_quiz()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- تحديث تحليلات الطالب
    PERFORM public.update_student_analytics(NEW.student_id);
    
    RETURN NEW;
END;
$$;

-- تفعيل المحفز
DROP TRIGGER IF EXISTS update_analytics_after_quiz ON public.quiz_attempts;
CREATE TRIGGER update_analytics_after_quiz
    AFTER INSERT ON public.quiz_attempts
    FOR EACH ROW
    EXECUTE FUNCTION public.trigger_update_analytics_on_quiz();

-- ============================================================
-- 7b. إضافة عمود is_dismissed إذا لم يكن موجوداً
-- ============================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'teacher_alerts' AND column_name = 'is_dismissed'
    ) THEN
        ALTER TABLE public.teacher_alerts ADD COLUMN is_dismissed BOOLEAN DEFAULT false;
    END IF;
END $$;

-- ============================================================
-- 8. VIEWS - طرق عرض مفيدة
-- ============================================================

-- عرض: طلاب الخطر العالي
CREATE OR REPLACE VIEW public.high_risk_students AS
SELECT 
    sa.*,
    u.email as student_email,
    u.raw_user_meta_data->>'full_name' as student_name
FROM public.student_analytics sa
JOIN auth.users u ON sa.student_id = u.id
WHERE sa.risk_level = 'high'
ORDER BY sa.risk_score DESC;

-- عرض: التنبيهات غير المقروءة مع بيانات الطالب
CREATE OR REPLACE VIEW public.unread_alerts_with_student AS
SELECT 
    ta.*,
    u.email as student_email,
    u.raw_user_meta_data->>'full_name' as student_name,
    u.raw_user_meta_data->>'avatar_url' as student_avatar
FROM public.teacher_alerts ta
JOIN auth.users u ON ta.student_id = u.id
WHERE ta.is_read = false AND ta.is_dismissed = false
ORDER BY ta.created_at DESC;

-- ============================================================
-- ✅ DONE - المرحلة 1 مكتملة
-- ============================================================
