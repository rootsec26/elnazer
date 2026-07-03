-- ============================================================
-- 🚨 TEACHER DASHBOARD - ADVANCED ALERTS SYSTEM
-- نظام التنبيهات الذكية + اكتشاف الانخفاض المفاجئ
-- ============================================================

-- ============================================================
-- 1. دالة Z-Score لاكتشاف القيم الشاذة (Anomaly Detection)
-- ============================================================
CREATE OR REPLACE FUNCTION public.detect_grade_anomaly(
    p_student_id UUID,
    p_lookback_count INTEGER DEFAULT 5  -- عدد الاختبارات السابقة للمقارنة
)
RETURNS TABLE (
    is_anomaly BOOLEAN,
    confidence DECIMAL,
    z_score DECIMAL,
    current_grade DECIMAL,
    mean_grade DECIMAL,
    std_deviation DECIMAL,
    trend TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_current_grade DECIMAL;
    v_mean DECIMAL;
    v_std_dev DECIMAL;
    v_z_score DECIMAL;
    v_is_anomaly BOOLEAN;
    v_confidence DECIMAL;
    v_trend TEXT;
    v_grades DECIMAL[];
BEGIN
    -- جلب آخر n+1 درجة (الحالية + السابقة)
    SELECT ARRAY_AGG(score ORDER BY created_at DESC)
    INTO v_grades
    FROM (
        SELECT score, created_at
        FROM public.quiz_attempts
        WHERE student_id = p_student_id
        ORDER BY created_at DESC
        LIMIT p_lookback_count + 1
    ) sub;
    
    -- يجب أن يكون هناك على الأقل 3 اختبارات
    IF array_length(v_grades, 1) IS NULL OR array_length(v_grades, 1) < 3 THEN
        RETURN QUERY SELECT false, 0::DECIMAL, 0::DECIMAL, 0::DECIMAL, 0::DECIMAL, 0::DECIMAL, 'insufficient_data'::TEXT;
        RETURN;
    END IF;
    
    -- الدرجة الحالية
    v_current_grade := v_grades[1];
    
    -- حساب المتوسط والانحراف المعياري للدرجات السابقة (بدون الحالية)
    SELECT 
        AVG(grade),
        STDDEV(grade)
    INTO v_mean, v_std_dev
    FROM UNNEST(v_grades[2:array_length(v_grades, 1)]) AS grade;
    
    -- تجنب القسمة على صفر
    IF v_std_dev IS NULL OR v_std_dev = 0 THEN
        v_std_dev := 1;
    END IF;
    
    -- حساب Z-Score
    v_z_score := (v_current_grade - v_mean) / v_std_dev;
    
    -- انخفاض مفاجئ = Z-Score < -1.5 (أقل من المتوسط بـ 1.5 انحراف معياري)
    v_is_anomaly := v_z_score < -1.5;
    
    -- حساب نسبة الثقة (0-100)
    v_confidence := LEAST(ROUND(ABS(v_z_score) / 3 * 100), 100);
    
    -- تحديد الاتجاه
    IF v_z_score < -2 THEN
        v_trend := 'sharp_drop';
    ELSIF v_z_score < -1.5 THEN
        v_trend := 'moderate_drop';
    ELSIF v_z_score > 1.5 THEN
        v_trend := 'improvement';
    ELSE
        v_trend := 'stable';
    END IF;
    
    RETURN QUERY SELECT 
        v_is_anomaly, 
        v_confidence, 
        ROUND(v_z_score::NUMERIC, 2),
        v_current_grade,
        ROUND(v_mean::NUMERIC, 2),
        ROUND(v_std_dev::NUMERIC, 2),
        v_trend;
END;
$$;

-- ============================================================
-- 2. دالة إنشاء تنبيه انخفاض درجة
-- ============================================================
CREATE OR REPLACE FUNCTION public.create_grade_drop_alert(
    p_student_id UUID,
    p_teacher_id UUID,
    p_quiz_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_anomaly RECORD;
    v_alert_id UUID;
    v_student_name TEXT;
    v_quiz_title TEXT;
    v_message TEXT;
    v_severity TEXT;
    v_suggested_action TEXT;
    v_metadata JSONB;
BEGIN
    -- فحص وجود انخفاض مفاجئ
    SELECT * INTO v_anomaly FROM public.detect_grade_anomaly(p_student_id, 5);
    
    -- إذا لم يكن هناك انخفاض، لا تنشئ تنبيه
    IF NOT v_anomaly.is_anomaly OR v_anomaly.confidence < 60 THEN
        RETURN NULL;
    END IF;
    
    -- جلب اسم الطالب
    SELECT raw_user_meta_data->>'full_name' INTO v_student_name
    FROM auth.users WHERE id = p_student_id;
    
    -- جلب عنوان الاختبار
    IF p_quiz_id IS NOT NULL THEN
        SELECT title INTO v_quiz_title FROM public.quizzes WHERE id = p_quiz_id;
    ELSE
        v_quiz_title := 'الاختبار الأخير';
    END IF;
    
    -- تحديد مستوى التنبيه
    IF v_anomaly.confidence >= 85 THEN
        v_severity := 'critical';
        v_message := format(
            '⚠️ انخفاض حاد في أداء الطالب %s!\n' ||
            'درجة %s: %s%% (متوسط سابق: %s%%)\n' ||
            'انخفاض بـ %s%% عن المعدل',
            v_student_name,
            v_quiz_title,
            ROUND(v_anomaly.current_grade::NUMERIC, 1),
            ROUND(v_anomaly.mean_grade::NUMERIC, 1),
            ROUND((v_anomaly.mean_grade - v_anomaly.current_grade)::NUMERIC, 1)
        );
        v_suggested_action := '🔴 مراجعة فورية: اتصل بالطالب أو اطلب مقابلة عاجلة. راجع آخر درس مع الطالب.';
    ELSIF v_anomaly.confidence >= 70 THEN
        v_severity := 'warning';
        v_message := format(
            '⚡ انخفاض ملحوظ في أداء الطالب %s\n' ||
            'درجة %s: %s%% (متوسط سابق: %s%%)',
            v_student_name,
            v_quiz_title,
            ROUND(v_anomaly.current_grade::NUMERIC, 1),
            ROUND(v_anomaly.mean_grade::NUMERIC, 1)
        );
        v_suggested_action := '🟡 متابعة: راقب الأداء في الاختبار القادم. أرسل تذكير بدراسة الموضوع.';
    ELSE
        v_severity := 'info';
        v_message := format(
            '📉 انخفاض بسيط في أداء الطالب %s',
            v_student_name
        );
        v_suggested_action := '🟢 متابعة عادية: راقب التقدم في الاختبارات القادمة.';
    END IF;
    
    -- إعداد البيانات الوصفية
    v_metadata := jsonb_build_object(
        'z_score', v_anomaly.z_score,
        'current_grade', v_anomaly.current_grade,
        'mean_grade', v_anomaly.mean_grade,
        'std_deviation', v_anomaly.std_deviation,
        'trend', v_anomaly.trend,
        'confidence', v_anomaly.confidence
    );
    
    -- إنشاء التنبيه
    INSERT INTO public.teacher_alerts (
        teacher_id,
        student_id,
        type,
        message,
        severity,
        suggested_action,
        related_quiz_id,
        metadata
    ) VALUES (
        p_teacher_id,
        p_student_id,
        'grade_drop',
        v_message,
        v_severity,
        v_suggested_action,
        p_quiz_id,
        v_metadata
    )
    RETURNING id INTO v_alert_id;
    
    RETURN v_alert_id;
END;
$$;

-- ============================================================
-- 3. دالة إنشاء تنبيه عدم نشاط
-- ============================================================
CREATE OR REPLACE FUNCTION public.create_inactivity_alert(
    p_student_id UUID,
    p_teacher_id UUID,
    p_days_threshold INTEGER DEFAULT 7
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_days_inactive INTEGER;
    v_last_active TIMESTAMP;
    v_alert_id UUID;
    v_student_name TEXT;
    v_risk_score INTEGER;
    v_severity TEXT;
    v_message TEXT;
BEGIN
    -- جلب بيانات الطالب
    SELECT 
        sa.days_since_active,
        sa.last_active_at,
        sa.risk_score,
        u.raw_user_meta_data->>'full_name'
    INTO v_days_inactive, v_last_active, v_risk_score, v_student_name
    FROM public.student_analytics sa
    JOIN auth.users u ON sa.student_id = u.id
    WHERE sa.student_id = p_student_id;
    
    -- إذا لم يتجاوز العتبة، لا تنشئ تنبيه
    IF v_days_inactive IS NULL OR v_days_inactive < p_days_threshold THEN
        RETURN NULL;
    END IF;
    
    -- تحديد مستوى التنبيه
    IF v_days_inactive >= 14 THEN
        v_severity := 'critical';
        v_message := format(
            '⛔ الطالب %s غير نشط منذ %s يوم!\n' ||
            'آخر نشاط: %s',
            v_student_name,
            v_days_inactive,
            COALESCE(TO_CHAR(v_last_active, 'YYYY-MM-DD'), 'غير معروف')
        );
    ELSIF v_days_inactive >= 7 THEN
        v_severity := 'warning';
        v_message := format(
            '⚠️ الطالب %s غائب منذ %s أيام',
            v_student_name,
            v_days_inactive
        );
    ELSE
        v_severity := 'info';
        v_message := format(
            'ℹ️ الطالب %s لم يُسجل دخول منذ %s أيام',
            v_student_name,
            v_days_inactive
        );
    END IF;
    
    -- إنشاء التنبيه
    INSERT INTO public.teacher_alerts (
        teacher_id,
        student_id,
        type,
        message,
        severity,
        suggested_action,
        metadata
    ) VALUES (
        p_teacher_id,
        p_student_id,
        'inactivity',
        v_message,
        v_severity,
        'تواصل مع الطالب للتأكد من عدم وجود مشاكل. أرسل تذكير بالدروس الجديدة.',
        jsonb_build_object('days_inactive', v_days_inactive, 'last_active', v_last_active)
    )
    RETURNING id INTO v_alert_id;
    
    RETURN v_alert_id;
END;
$$;

-- ============================================================
-- 4. دالة إنشاء تنبيه مستوى خطر عالي
-- ============================================================
CREATE OR REPLACE FUNCTION public.create_risk_alert(
    p_student_id UUID,
    p_teacher_id UUID,
    p_previous_risk_level TEXT DEFAULT 'low'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_current_risk TEXT;
    v_risk_score INTEGER;
    v_alert_id UUID;
    v_student_name TEXT;
    v_message TEXT;
    v_severity TEXT;
BEGIN
    -- جلب بيانات المخاطر الحالية
    SELECT 
        sa.risk_level,
        sa.risk_score,
        u.raw_user_meta_data->>'full_name'
    INTO v_current_risk, v_risk_score, v_student_name
    FROM public.student_analytics sa
    JOIN auth.users u ON sa.student_id = u.id
    WHERE sa.student_id = p_student_id;
    
    -- لا تنشئ تنبيه إذا لم يتغير المستوى للأعلى
    IF v_current_risk = p_previous_risk_level OR v_current_risk = 'low' THEN
        RETURN NULL;
    END IF;
    
    -- إنشاء التنبيه حسب المستوى
    IF v_current_risk = 'high' THEN
        v_severity := 'critical';
        v_message := format(
            '🚨 مستوى الخطر مرتفع للطالب %s!\n' ||
            'Risk Score: %s/100\n' ||
            'الطالب يحتاج تدخل عاجل!',
            v_student_name,
            v_risk_score
        );
        
        INSERT INTO public.teacher_alerts (
            teacher_id, student_id, type, message, severity,
            suggested_action, metadata
        ) VALUES (
            p_teacher_id, p_student_id, 'risk_level_change', v_message, v_severity,
            '🔴 تدخل فوري مطلوب: اجتماع مع الطالب، مراجعة مشاكله، وضع خطة تحسين.',
            jsonb_build_object('risk_score', v_risk_score, 'risk_level', v_current_risk, 'previous_level', p_previous_risk_level)
        )
        RETURNING id INTO v_alert_id;
        
    ELSIF v_current_risk = 'medium' THEN
        v_severity := 'warning';
        v_message := format(
            '⚠️ ارتفاع مستوى الخطر للطالب %s\n' ||
            'Risk Score: %s/100',
            v_student_name,
            v_risk_score
        );
        
        INSERT INTO public.teacher_alerts (
            teacher_id, student_id, type, message, severity,
            suggested_action, metadata
        ) VALUES (
            p_teacher_id, p_student_id, 'risk_level_change', v_message, v_severity,
            '🟡 متابعة مكثفة: راقب أداء الطالب في الاختبارات القادمة، قدم دعم إضافي.',
            jsonb_build_object('risk_score', v_risk_score, 'risk_level', v_current_risk, 'previous_level', p_previous_risk_level)
        )
        RETURNING id INTO v_alert_id;
    END IF;
    
    RETURN v_alert_id;
END;
$$;

-- ============================================================
-- 5. دالة فحص جميع الطلاب وإنشاء التنبيهات اللازمة
-- ============================================================
CREATE OR REPLACE FUNCTION public.process_all_student_alerts(
    p_teacher_id UUID DEFAULT NULL  -- NULL = كل المدرسين
)
RETURNS TABLE (
    student_id UUID,
    alert_type TEXT,
    alert_id UUID,
    created BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_student RECORD;
    v_alert_id UUID;
    v_previous_risk TEXT;
BEGIN
    -- حلقة على جميع الطلاب النشطين
    FOR v_student IN 
        SELECT 
            sa.student_id,
            sa.teacher_id,
            sa.risk_level,
            sa.days_since_active,
            sa.risk_score
        FROM public.student_analytics sa
        WHERE (p_teacher_id IS NULL OR sa.teacher_id = p_teacher_id)
            AND sa.is_monitored = true
    LOOP
        -- 1. فحص انخفاض الأداء (مطلوب quiz جديد)
        -- يتم تلقائياً عن طريق trigger
        
        -- 2. فحص قلة النشاط
        IF v_student.days_since_active >= 7 THEN
            v_alert_id := public.create_inactivity_alert(
                v_student.student_id, 
                v_student.teacher_id,
                7
            );
            
            IF v_alert_id IS NOT NULL THEN
                RETURN QUERY SELECT v_student.student_id, 'inactivity'::TEXT, v_alert_id, true;
            END IF;
        END IF;
        
        -- 3. فحص تغير مستوى الخطر (محاكاة - يحتاج تخزين المستوى السابق)
        v_previous_risk := CASE 
            WHEN v_student.risk_score < 30 THEN 'low'
            WHEN v_student.risk_score < 60 THEN 'medium'
            ELSE 'high'
        END;
        
        -- TODO: قارن مع المستوى المخزن في الجدول
    END LOOP;
    
    RETURN;
END;
$$;

-- ============================================================
-- 6. دالة ويب هوك لإرسال الإشعارات (Webhook)
-- ============================================================
CREATE OR REPLACE FUNCTION public.send_alert_webhook()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_webhook_url TEXT := 'https://your-app.com/api/webhooks/teacher-alerts';  -- عدل هذا
    v_payload JSONB;
    v_response TEXT;
BEGIN
    -- إعداد البيانات
    v_payload := jsonb_build_object(
        'alert_id', NEW.id,
        'teacher_id', NEW.teacher_id,
        'student_id', NEW.student_id,
        'type', NEW.type,
        'message', NEW.message,
        'severity', NEW.severity,
        'created_at', NEW.created_at
    );
    
    -- إرسال إلى الـ webhook (محاكاة - يحتاج pg_net أو http extension)
    -- RAISE NOTICE 'Sending webhook: %', v_payload;
    
    -- TODO: تفعيل باستخدام pg_net أو Edge Function
    
    RETURN NEW;
END;
$$;

-- تفعيل المحفز
DROP TRIGGER IF EXISTS send_webhook_on_alert ON public.teacher_alerts;
CREATE TRIGGER send_webhook_on_alert
    AFTER INSERT ON public.teacher_alerts
    FOR EACH ROW
    WHEN (NEW.severity IN ('warning', 'critical'))  -- فقط للتنبيهات المهمة
    EXECUTE FUNCTION public.send_alert_webhook();

-- ============================================================
-- 7. دالة مسح التنبيهات القديمة (Maintenance)
-- ============================================================
CREATE OR REPLACE FUNCTION public.cleanup_old_alerts(
    p_days_to_keep INTEGER DEFAULT 30
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_deleted_count INTEGER;
BEGIN
    DELETE FROM public.teacher_alerts
    WHERE created_at < NOW() - INTERVAL '1 day' * p_days_to_keep
        AND is_read = true;  -- فقط المقروءة
    
    GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
    
    RETURN v_deleted_count;
END;
$$;

-- ============================================================
-- 8. View: ملخص تنبيهات المدرس
-- ============================================================
CREATE OR REPLACE VIEW public.teacher_alerts_summary AS
SELECT 
    teacher_id,
    COUNT(*) FILTER (WHERE is_read = false) as unread_count,
    COUNT(*) FILTER (WHERE severity = 'critical' AND is_read = false) as critical_unread,
    COUNT(*) FILTER (WHERE severity = 'warning' AND is_read = false) as warning_unread,
    COUNT(*) as total_alerts,
    MAX(created_at) as last_alert_at
FROM public.teacher_alerts
GROUP BY teacher_id;

-- ============================================================
-- 9. View: إحصائيات الطلاب مع آخر تنبيه
-- ============================================================
DROP VIEW IF EXISTS public.students_with_last_alert CASCADE;
CREATE VIEW public.students_with_last_alert AS
SELECT 
    sa.*,
    (SELECT jsonb_build_object(
        'id', ta.id,
        'type', ta.type,
        'message', ta.message,
        'severity', ta.severity,
        'created_at', ta.created_at,
        'is_read', ta.is_read
    ) ORDER BY ta.created_at DESC LIMIT 1) as last_alert
FROM public.student_analytics sa
LEFT JOIN public.teacher_alerts ta ON sa.student_id = ta.student_id;

-- ============================================================
-- ✅ المرحلة 2 من نظام التنبيهات مكتملة
-- ============================================================
