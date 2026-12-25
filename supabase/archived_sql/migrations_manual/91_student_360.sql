-- =====================================================================
-- Migration 91: Student 360 — admin student profile RPCs + notes
--
-- ADDITIVE ONLY. Adds:
--   * admin_student_notes        private admin notes per student (admin-only RLS)
--   * admin_student_search()     paginated/filterable/sortable student list
--   * admin_student_overview()   one-call profile + account + stats + aura + activity
--   * admin_student_progress()   per-course content progress + quiz attempts
--   * admin_quiz_attempt_review() question-level right/wrong for one attempt
--   * admin_enroll_student()     admin-side enrollment (students can't self-insert for others)
--   * admin_unenroll_student()   mark enrollment expired
--
-- Every RPC: SECURITY DEFINER, SET search_path, admin check via public.is_admin().
-- No passwords/tokens/session data is ever returned.
-- Apply manually. NOT auto-applied.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 0. Indexes for the hot lookup paths
-- ---------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_lecture_progress_student
    ON public.lecture_progress (student_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user_finished
    ON public.quiz_attempts (user_id, finished_at DESC);
CREATE INDEX IF NOT EXISTS idx_video_progress_user
    ON public.video_progress (user_id);
CREATE INDEX IF NOT EXISTS idx_analytics_user_created
    ON public.analytics (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_student_profiles_user
    ON public.student_profiles (user_id);
CREATE INDEX IF NOT EXISTS idx_admin_student_notes_student
    ON public.admin_student_notes (student_id, created_at DESC);

-- ---------------------------------------------------------------------
-- 1. admin_student_notes — private notes, admin-only RLS
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_student_notes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    admin_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    note text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_student_notes ENABLE ROW LEVEL SECURITY;

-- Admins (any role incl. doctor) can do everything; students see nothing.
CREATE POLICY "asn_admin_all" ON public.admin_student_notes
    FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

REVOKE ALL ON public.admin_student_notes FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_student_notes TO authenticated;

-- ---------------------------------------------------------------------
-- 2. admin_student_search — paginated student list
--    Returns { total, page, page_size, rows[] }
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_student_search(
    p_search text DEFAULT '',
    p_course_id uuid DEFAULT NULL,
    p_status text DEFAULT '',          -- 'active'|'expired'|'banned'|'inactive'|''
    p_level text DEFAULT '',
    p_inactive_days integer DEFAULT NULL,
    p_sort text DEFAULT 'registered_at',-- name|email|registered_at|last_sign_in|avg_score|quizzes
    p_dir text DEFAULT 'desc',          -- asc|desc
    p_page integer DEFAULT 1,
    p_page_size integer DEFAULT 25
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_admin uuid := auth.uid();
    v_direction text := CASE WHEN lower(COALESCE(p_dir,'')) = 'asc' THEN 'ASC' ELSE 'DESC' END;
    v_sort text := lower(COALESCE(p_sort,''));
    v_search text := '%' || lower(btrim(COALESCE(p_search,''))) || '%';
    v_page int := GREATEST(COALESCE(p_page,1), 1);
    v_size int := LEAST(GREATEST(COALESCE(p_page_size,25), 1), 200);
    v_offset int;
    v_total int;
    v_rows jsonb;
BEGIN
    IF v_admin IS NULL OR NOT public.is_admin(v_admin) THEN
        RETURN jsonb_build_object('error', 'forbidden');
    END IF;

    v_offset := (v_page - 1) * v_size;

    -- One grouped pass each: cheap enough to sort/paginate on real columns
    EXECUTE 'DROP TABLE IF EXISTS _s360_enr';
    EXECUTE 'CREATE TEMP TABLE _s360_enr ON COMMIT DROP AS
        SELECT student_id,
               count(*) AS enrollments_count,
               count(*) FILTER (WHERE status = ''active'') AS active_enrollments,
               count(*) FILTER (WHERE status = ''expired'') AS expired_enrollments
        FROM public.enrollments GROUP BY student_id';

    EXECUTE 'DROP TABLE IF EXISTS _s360_quiz';
    EXECUTE 'CREATE TEMP TABLE _s360_quiz ON COMMIT DROP AS
        SELECT user_id,
               count(*) AS quizzes_taken,
               avg(COALESCE(percentage_score,
                    CASE WHEN total_questions > 0
                         THEN score::numeric / total_questions * 100 END, 0)) AS avg_score
        FROM public.quiz_attempts
        WHERE finished_at IS NOT NULL
        GROUP BY user_id';

    EXECUTE 'DROP TABLE IF EXISTS _s360_base';
    EXECUTE $s360base$
    CREATE TEMP TABLE _s360_base ON COMMIT DROP AS
    SELECT
        u.id AS user_id,
        u.email,
        u.created_at AS registered_at,
        u.last_sign_in_at,
        COALESCE(sp.first_name, u.raw_user_meta_data->>'first_name','') AS first_name,
        COALESCE(sp.last_name,  u.raw_user_meta_data->>'last_name','')  AS last_name,
        COALESCE(sp.student_phone, u.raw_user_meta_data->>'phone','')   AS phone,
        COALESCE(p.academic_level, sp.academic_level, u.raw_user_meta_data->>'academic_level','') AS academic_level,
        COALESCE(en.enrollments_count,0)  AS enrollments_count,
        COALESCE(en.active_enrollments,0) AS active_enrollments,
        COALESCE(en.expired_enrollments,0) AS expired_enrollments,
        COALESCE(qz.quizzes_taken,0)      AS quizzes_taken,
        COALESCE(qz.avg_score,0)          AS avg_quiz_score
    FROM auth.users u
    LEFT JOIN public.profiles p ON p.id = u.id
    LEFT JOIN public.student_profiles sp ON sp.user_id = u.id
    LEFT JOIN _s360_enr en ON en.student_id = u.id
    LEFT JOIN _s360_quiz qz ON qz.user_id = u.id
    WHERE u.email IS NOT NULL
      AND ($1 = '%%' OR
           lower(COALESCE(u.email,'')) LIKE $1 OR
           lower(COALESCE(sp.first_name,'') || ' ' || COALESCE(sp.last_name,'')) LIKE $1 OR
           lower(COALESCE(u.raw_user_meta_data->>'first_name','') || ' ' || COALESCE(u.raw_user_meta_data->>'last_name','')) LIKE $1 OR
           COALESCE(sp.student_phone,'') LIKE $1 OR
           COALESCE(u.raw_user_meta_data->>'phone','') LIKE $1)
      AND ($2 IS NULL OR btrim($2) = '' OR
           COALESCE(p.academic_level, sp.academic_level, u.raw_user_meta_data->>'academic_level','') = $2)
      AND ($3 IS NULL OR u.last_sign_in_at IS NULL OR
           u.last_sign_in_at < now() - make_interval(days => $3))
    $s360base$ USING v_search, p_level, p_inactive_days;

    -- Optional course filter
    IF p_course_id IS NOT NULL THEN
        DELETE FROM _s360_base b
        WHERE NOT EXISTS (
            SELECT 1 FROM public.enrollments e
            WHERE e.student_id = b.user_id AND e.course_id = p_course_id
        );
    END IF;

    -- Status filter (uses pre-aggregated columns where possible)
    IF p_status = 'banned' THEN
        DELETE FROM _s360_base b
        WHERE NOT EXISTS (
            SELECT 1 FROM public.student_bans sb
            WHERE sb.student_id = b.user_id AND sb.is_active
              AND (sb.ban_expires_at IS NULL OR sb.ban_expires_at > now())
        );
    ELSIF p_status = 'active' THEN
        DELETE FROM _s360_base b WHERE b.active_enrollments = 0;
    ELSIF p_status = 'expired' THEN
        DELETE FROM _s360_base b WHERE NOT (b.expired_enrollments > 0 AND b.active_enrollments = 0);
    ELSIF p_status = 'inactive' THEN
        -- No sign-in within 30 days AND no quiz/lecture activity ever tracked recently
        DELETE FROM _s360_base b
        WHERE (b.last_sign_in_at IS NOT NULL AND b.last_sign_in_at > now() - interval '30 days')
           OR EXISTS (SELECT 1 FROM public.quiz_attempts qa WHERE qa.user_id = b.user_id AND qa.finished_at > now() - interval '30 days')
           OR EXISTS (SELECT 1 FROM public.lecture_progress lp WHERE lp.student_id = b.user_id AND lp.last_watched_at > now() - interval '30 days');
    END IF;

    SELECT count(*) INTO v_total FROM _s360_base;

    -- Sort + paginate on REAL columns (whitelisted — no user input in identifiers)
    EXECUTE 'DROP TABLE IF EXISTS _s360_page';
    EXECUTE format($f$
        CREATE TEMP TABLE _s360_page ON COMMIT DROP AS
        SELECT b.*, row_number() OVER (ORDER BY %s %s NULLS LAST) AS ord
        FROM _s360_base b
        ORDER BY %s %s NULLS LAST
        LIMIT %s OFFSET %s
    $f$,
        CASE v_sort
            WHEN 'name'        THEN 'b.first_name'
            WHEN 'email'       THEN 'b.email'
            WHEN 'last_sign_in' THEN 'b.last_sign_in_at'
            WHEN 'avg_score'   THEN 'b.avg_quiz_score'
            WHEN 'quizzes'     THEN 'b.quizzes_taken'
            WHEN 'courses'     THEN 'b.enrollments_count'
            ELSE 'b.registered_at'
        END,
        v_direction,
        CASE v_sort
            WHEN 'name'        THEN 'b.first_name'
            WHEN 'email'       THEN 'b.email'
            WHEN 'last_sign_in' THEN 'b.last_sign_in_at'
            WHEN 'avg_score'   THEN 'b.avg_quiz_score'
            WHEN 'quizzes'     THEN 'b.quizzes_taken'
            WHEN 'courses'     THEN 'b.enrollments_count'
            ELSE 'b.registered_at'
        END,
        v_direction,
        v_size, v_offset);

    -- Enrich ONLY the page rows (bounded work) with heavier aggregates
    SELECT COALESCE(jsonb_agg(row_to_json(r)::jsonb ORDER BY r.ord), '[]'::jsonb)
    INTO v_rows
    FROM (
        SELECT
            b.ord, b.user_id, b.email, b.first_name, b.last_name, b.phone,
            b.academic_level, b.registered_at, b.last_sign_in_at,
            b.enrollments_count, b.active_enrollments, b.expired_enrollments,
            b.quizzes_taken,
            ROUND(b.avg_quiz_score::numeric,1) AS avg_quiz_score,
            COALESCE(vp.videos_completed,0)      AS videos_completed,
            COALESCE(vp.watch_seconds,0)         AS watch_seconds,
            la.last_activity_at,
            (SELECT count(*) FROM public.student_bans sb
              WHERE sb.student_id = b.user_id AND sb.is_active
                AND (sb.ban_expires_at IS NULL OR sb.ban_expires_at > now())) > 0 AS is_banned
        FROM _s360_page b
        LEFT JOIN LATERAL (
            SELECT count(*) FILTER (WHERE vp.is_completed) AS videos_completed,
                   COALESCE(sum(vp.progress_seconds),0) AS watch_seconds
            FROM public.video_progress vp WHERE vp.user_id = b.user_id
        ) vp ON true
        LEFT JOIN LATERAL (
            SELECT greatest(
                (SELECT max(qa.finished_at) FROM public.quiz_attempts qa WHERE qa.user_id = b.user_id),
                (SELECT max(lp.last_watched_at) FROM public.lecture_progress lp WHERE lp.student_id = b.user_id),
                (SELECT max(an.created_at) FROM public.analytics an WHERE an.user_id = b.user_id),
                (SELECT max(e.updated_at) FROM public.enrollments e WHERE e.student_id = b.user_id)
            ) AS last_activity_at
        ) la ON true
    ) r;

    RETURN jsonb_build_object(
        'total', v_total,
        'page', v_page,
        'page_size', v_size,
        'rows', v_rows
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_student_search(text,uuid,text,text,integer,text,text,integer,integer) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.admin_student_search(text,uuid,text,text,integer,text,text,integer,integer) FROM anon, public;

-- ---------------------------------------------------------------------
-- 3. admin_student_overview — everything about one student in one call
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_student_overview(p_student_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_admin uuid := auth.uid();
    v_profile jsonb;
    v_account jsonb;
    v_stats jsonb;
    v_aura jsonb;
    v_activity jsonb;
BEGIN
    IF v_admin IS NULL OR NOT public.is_admin(v_admin) THEN
        RETURN jsonb_build_object('error', 'forbidden');
    END IF;
    IF p_student_id IS NULL THEN
        RETURN jsonb_build_object('error', 'missing_student');
    END IF;

    -- Profile (view + profiles + student_profiles)
    SELECT jsonb_build_object(
        'user_id', u.id,
        'email', u.email,
        'registered_at', u.created_at,
        'last_sign_in_at', u.last_sign_in_at,
        'email_confirmed', u.email_confirmed_at IS NOT NULL,
        'first_name', COALESCE(sp.first_name, u.raw_user_meta_data->>'first_name',''),
        'last_name',  COALESCE(sp.last_name,  u.raw_user_meta_data->>'last_name',''),
        'student_phone', COALESCE(sp.student_phone, u.raw_user_meta_data->>'phone',''),
        'parent_phone',  COALESCE(sp.parent_phone,  ''),
        'academic_level', COALESCE(p.academic_level, sp.academic_level, u.raw_user_meta_data->>'academic_level',''),
        'secondary_level', COALESCE(sp.secondary_level,''),
        'avatar_url', COALESCE(p.avatar_url,''),
        'full_name', COALESCE(p.full_name, p.display_name,'')
    ) INTO v_profile
    FROM auth.users u
    LEFT JOIN public.profiles p ON p.id = u.id
    LEFT JOIN public.student_profiles sp ON sp.user_id = u.id
    WHERE u.id = p_student_id;

    IF v_profile IS NULL THEN
        RETURN jsonb_build_object('error', 'not_found');
    END IF;

    -- Account status: active ban + aura pause
    SELECT jsonb_build_object(
        'is_banned', EXISTS (
            SELECT 1 FROM public.student_bans sb
            WHERE sb.student_id = p_student_id AND sb.is_active
              AND (sb.ban_expires_at IS NULL OR sb.ban_expires_at > now())),
        'active_bans', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                'id', sb.id, 'ban_type', sb.ban_type, 'ban_reason', sb.ban_reason,
                'banned_at', sb.banned_at, 'ban_expires_at', sb.ban_expires_at,
                'is_active', sb.is_active) ORDER BY sb.banned_at DESC)
            FROM public.student_bans sb
            WHERE sb.student_id = p_student_id AND sb.is_active), '[]'::jsonb),
        'aura_paused_until', (SELECT ap.paused_until FROM public.aura_user_pauses ap WHERE ap.user_id = p_student_id),
        'aura_flags_count', (SELECT count(*) FROM public.aura_flags af WHERE af.user_id = p_student_id)
    ) INTO v_account;

    -- Headline stats
    SELECT jsonb_build_object(
        'enrollments_total', (SELECT count(*) FROM public.enrollments e WHERE e.student_id = p_student_id),
        'enrollments_active', (SELECT count(*) FROM public.enrollments e WHERE e.student_id = p_student_id AND e.status='active'),
        'lectures_completed', (SELECT count(*) FROM public.lecture_progress lp WHERE lp.student_id = p_student_id AND lp.is_completed),
        'lectures_in_progress', (SELECT count(*) FROM public.lecture_progress lp WHERE lp.student_id = p_student_id AND NOT lp.is_completed AND lp.progress_percentage > 0),
        'watch_seconds', COALESCE((
            SELECT sum(lp.watched_duration) FROM public.lecture_progress lp WHERE lp.student_id = p_student_id),0)
            + COALESCE((SELECT sum(vp.progress_seconds) FROM public.video_progress vp WHERE vp.user_id = p_student_id),0),
        'quizzes_taken', (SELECT count(*) FROM public.quiz_attempts qa WHERE qa.user_id = p_student_id AND qa.finished_at IS NOT NULL),
        'avg_quiz_score', (SELECT ROUND(avg(COALESCE(qa.percentage_score,
                CASE WHEN qa.total_questions>0 THEN qa.score::numeric/qa.total_questions*100 END,0))::numeric,1)
            FROM public.quiz_attempts qa WHERE qa.user_id = p_student_id AND qa.finished_at IS NOT NULL),
        'files_opened', (SELECT count(DISTINCT an.content_id) FROM public.analytics an
            WHERE an.user_id = p_student_id AND an.action_type='download' AND an.content_type='file'),
        'last_activity_at', greatest(
            (SELECT max(qa.finished_at) FROM public.quiz_attempts qa WHERE qa.user_id = p_student_id),
            (SELECT max(lp.last_watched_at) FROM public.lecture_progress lp WHERE lp.student_id = p_student_id),
            (SELECT max(an.created_at) FROM public.analytics an WHERE an.user_id = p_student_id),
            (SELECT max(e.updated_at) FROM public.enrollments e WHERE e.student_id = p_student_id),
            u.last_sign_in_at)
    ) INTO v_stats
    FROM auth.users u WHERE u.id = p_student_id;

    -- AuraAI usage (counts only — no message text)
    SELECT jsonb_build_object(
        'tutor_sessions', (SELECT count(*) FROM public.aura_sessions s WHERE s.user_id = p_student_id),
        'tutor_sessions_completed', (SELECT count(*) FROM public.aura_sessions s WHERE s.user_id = p_student_id AND s.status='completed'),
        'verdicts', (SELECT count(*) FROM public.aura_verdicts v WHERE v.user_id = p_student_id),
        'badges_awarded', (SELECT count(*) FROM public.aura_verdicts v WHERE v.user_id = p_student_id AND v.badge_awarded),
        'free_conversations', (SELECT count(*) FROM public.aura_free_conversations c WHERE c.user_id = p_student_id),
        'free_messages', (SELECT count(*) FROM public.aura_free_messages m WHERE m.user_id = p_student_id),
        'flags_count', (SELECT count(*) FROM public.aura_flags f WHERE f.user_id = p_student_id)
    ) INTO v_aura;

    -- Recent activity timeline (last 40 events, mixed sources)
    SELECT COALESCE(jsonb_agg(ev ORDER BY ev.at DESC), '[]'::jsonb) INTO v_activity
    FROM (
        SELECT * FROM (
        SELECT e.created_at AS at, 'enrollment'::text AS kind,
               'enroll:' || c.title AS label, e.status AS detail
        FROM public.enrollments e JOIN public.courses c ON c.id = e.course_id
        WHERE e.student_id = p_student_id
        UNION ALL
        SELECT qa.finished_at, 'quiz', 'quiz:' || COALESCE(qz.title,''),
               qa.score::text || '/' || qa.total_questions::text
        FROM public.quiz_attempts qa LEFT JOIN public.quizzes qz ON qz.id = qa.quiz_id
        WHERE qa.user_id = p_student_id AND qa.finished_at IS NOT NULL
        UNION ALL
        SELECT lp.last_watched_at, 'lecture', 'lecture:' || COALESCE(cv.title, cs.title, ''),
               lp.content_type || ':' || lp.progress_percentage::text || '%'
        FROM public.lecture_progress lp
        LEFT JOIN public.course_videos cv ON cv.id = lp.video_id
        LEFT JOIN public.course_summaries cs ON cs.id = lp.summary_id
        WHERE lp.student_id = p_student_id
        UNION ALL
        SELECT an.created_at, 'analytics', 'analytics:' || an.action_type || ':' || an.content_type, NULL
        FROM public.analytics an
        WHERE an.user_id = p_student_id
        ) u
        ORDER BY u.at DESC NULLS LAST
        LIMIT 40
    ) ev;

    RETURN jsonb_build_object(
        'profile', v_profile,
        'account', v_account,
        'stats', v_stats,
        'aura', v_aura,
        'recent_activity', v_activity
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_student_overview(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.admin_student_overview(uuid) FROM anon, public;

-- ---------------------------------------------------------------------
-- 4. admin_student_progress — per-course items + quiz attempts
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_student_progress(p_student_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_admin uuid := auth.uid();
    v_courses jsonb;
    v_quizzes jsonb;
BEGIN
    IF v_admin IS NULL OR NOT public.is_admin(v_admin) THEN
        RETURN jsonb_build_object('error', 'forbidden');
    END IF;

    -- Per-enrollment course content with progress merged from
    -- lecture_progress (primary) and video_progress (fallback seconds)
    SELECT COALESCE(jsonb_agg(course_row ORDER BY course_row.enrolled_at DESC), '[]'::jsonb)
    INTO v_courses
    FROM (
        SELECT
            e.id AS enrollment_id, e.course_id, e.status, e.created_at AS enrolled_at,
            c.title AS course_title,
            COALESCE(items.items, '[]'::jsonb) AS items,
            COALESCE(items.completed_count,0) AS completed_count,
            COALESCE(items.total_count,0) AS total_count
        FROM public.enrollments e
        JOIN public.courses c ON c.id = e.course_id
        LEFT JOIN LATERAL (
            SELECT
                jsonb_agg(item ORDER BY item.unit_name NULLS LAST, item.order_index NULLS LAST, item.kind) AS items,
                count(*) FILTER (WHERE item.is_completed) AS completed_count,
                count(*) AS total_count
            FROM (
                SELECT 'video'::text AS kind, cv.id, cv.title,
                       COALESCE(cv.unit_name,'') AS unit_name, cv.order_index,
                       COALESCE(lp.is_completed,false) AS is_completed,
                       COALESCE(lp.progress_percentage,0) AS progress_percentage,
                       GREATEST(COALESCE(lp.watched_duration,0), COALESCE(vp.progress_seconds,0)) AS watched_seconds,
                       COALESCE(lp.last_watched_at, vp.last_watched_at) AS last_watched_at,
                       cv.duration
                FROM public.course_videos cv
                LEFT JOIN public.lecture_progress lp
                    ON lp.video_id = cv.id AND lp.student_id = p_student_id
                LEFT JOIN public.video_progress vp
                    ON vp.video_id = cv.id AND vp.user_id = p_student_id
                WHERE cv.course_id = e.course_id
                UNION ALL
                SELECT 'summary'::text, cs.id, cs.title,
                       COALESCE(cs.unit_name,''), cs.order_index,
                       COALESCE(lp.is_completed,false),
                       COALESCE(lp.progress_percentage,0),
                       COALESCE(lp.watched_duration,0),
                       lp.last_watched_at, NULL
                FROM public.course_summaries cs
                LEFT JOIN public.lecture_progress lp
                    ON lp.summary_id = cs.id AND lp.student_id = p_student_id
                WHERE cs.course_id = e.course_id
                UNION ALL
                SELECT 'file'::text, cf.id, cf.title,
                       '', cf.order_index,
                       EXISTS (SELECT 1 FROM public.analytics an
                               WHERE an.user_id = p_student_id
                                 AND an.action_type='download'
                                 AND an.content_type='file'
                                 AND an.content_id = cf.id),
                       CASE WHEN EXISTS (SELECT 1 FROM public.analytics an
                               WHERE an.user_id = p_student_id
                                 AND an.action_type='download'
                                 AND an.content_type='file'
                                 AND an.content_id = cf.id) THEN 100 ELSE 0 END,
                       0, NULL, cf.file_size
                FROM public.course_files cf
                WHERE cf.course_id = e.course_id
            ) item
        ) items ON true
        WHERE e.student_id = p_student_id
    ) course_row;

    -- Quiz attempts with quiz metadata (no course link exists on quizzes —
    -- subject/unit_name is the best available grouping)
    SELECT COALESCE(jsonb_agg(qa_row ORDER BY qa_row.finished_at DESC NULLS LAST), '[]'::jsonb)
    INTO v_quizzes
    FROM (
        SELECT
            qa.id AS attempt_id, qa.quiz_id, qa.score, qa.total_questions,
            qa.started_at, qa.finished_at, qa.time_taken_seconds,
            COALESCE(qa.completed_at, qa.finished_at, qa.started_at) AS created_at,
            ROW_NUMBER() OVER (PARTITION BY qa.quiz_id ORDER BY qa.finished_at) AS attempt_no,
            COUNT(*) OVER (PARTITION BY qa.quiz_id) AS attempts_for_quiz,
            COALESCE(qz.title,'') AS quiz_title,
            COALESCE(qz.subject,'') AS subject,
            COALESCE(qz.unit_name,'') AS unit_name,
            ROUND(COALESCE(qa.percentage_score,
                CASE WHEN qa.total_questions>0 THEN qa.score::numeric/qa.total_questions*100 END,0)::numeric,1) AS percentage
        FROM public.quiz_attempts qa
        LEFT JOIN public.quizzes qz ON qz.id = qa.quiz_id
        WHERE qa.user_id = p_student_id
        ORDER BY qa.finished_at DESC NULLS LAST
        LIMIT 200
    ) qa_row;

    RETURN jsonb_build_object('courses', v_courses, 'quiz_attempts', v_quizzes);
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_student_progress(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.admin_student_progress(uuid) FROM anon, public;

-- ---------------------------------------------------------------------
-- 5. admin_quiz_attempt_review — question-level review for ONE attempt
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_quiz_attempt_review(p_attempt_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_admin uuid := auth.uid();
    v_attempt record;
    v_questions jsonb;
BEGIN
    IF v_admin IS NULL OR NOT public.is_admin(v_admin) THEN
        RETURN jsonb_build_object('error', 'forbidden');
    END IF;

    SELECT qa.id, qa.quiz_id, qa.user_id, qa.score, qa.total_questions,
           qa.started_at, qa.finished_at, qa.time_taken_seconds, qa.answers
    INTO v_attempt
    FROM public.quiz_attempts qa WHERE qa.id = p_attempt_id;

    IF v_attempt IS NULL THEN
        RETURN jsonb_build_object('error', 'not_found');
    END IF;

    SELECT COALESCE(jsonb_agg(q ORDER BY q.ord), '[]'::jsonb) INTO v_questions
    FROM (
        SELECT
            qq.id AS question_id,
            COALESCE(qq.order_index, 0) AS ord,
            qq.question_text AS question,
            qq.options,
            qq.correct_option AS correct_answer,
            qq.explanation,
            (ans.elem->>'selected_option')::int AS selected_option,
            CASE
                WHEN (ans.elem->>'selected_option') IS NULL THEN NULL
                ELSE (ans.elem->>'selected_option')::int = qq.correct_option
            END AS is_correct
        FROM public.quiz_questions qq
        LEFT JOIN LATERAL (
            SELECT jsonb_array_elements(COALESCE(v_attempt.answers,'[]'::jsonb)) AS elem
        ) ans ON (ans.elem->>'question_id')::uuid = qq.id
        WHERE qq.quiz_id = v_attempt.quiz_id
    ) q;

    RETURN jsonb_build_object(
        'attempt', jsonb_build_object(
            'id', v_attempt.id, 'quiz_id', v_attempt.quiz_id,
            'score', v_attempt.score, 'total_questions', v_attempt.total_questions,
            'started_at', v_attempt.started_at, 'finished_at', v_attempt.finished_at,
            'time_taken_seconds', v_attempt.time_taken_seconds),
        'questions', v_questions
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_quiz_attempt_review(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.admin_quiz_attempt_review(uuid) FROM anon, public;

-- ---------------------------------------------------------------------
-- 6. admin_enroll_student / admin_unenroll_student
--    enrollments INSERT policy is student-only, so admins need DEFINER RPCs.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_enroll_student(p_student_id uuid, p_course_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_admin uuid := auth.uid();
    v_id uuid;
BEGIN
    IF v_admin IS NULL OR NOT public.is_admin(v_admin) THEN
        RETURN jsonb_build_object('error', 'forbidden');
    END IF;
    IF p_student_id IS NULL OR p_course_id IS NULL THEN
        RETURN jsonb_build_object('error', 'missing_args');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.courses c WHERE c.id = p_course_id) THEN
        RETURN jsonb_build_object('error', 'course_not_found');
    END IF;

    INSERT INTO public.enrollments (student_id, course_id, status, updated_at)
    VALUES (p_student_id, p_course_id, 'active', now())
    ON CONFLICT (student_id, course_id)
    DO UPDATE SET status = 'active', updated_at = now()
    RETURNING id INTO v_id;

    RETURN jsonb_build_object('ok', true, 'enrollment_id', v_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_enroll_student(uuid,uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.admin_enroll_student(uuid,uuid) FROM anon, public;

CREATE OR REPLACE FUNCTION public.admin_unenroll_student(p_student_id uuid, p_course_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_admin uuid := auth.uid();
BEGIN
    IF v_admin IS NULL OR NOT public.is_admin(v_admin) THEN
        RETURN jsonb_build_object('error', 'forbidden');
    END IF;

    UPDATE public.enrollments
    SET status = 'expired', updated_at = now()
    WHERE student_id = p_student_id AND course_id = p_course_id;

    RETURN jsonb_build_object('ok', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_unenroll_student(uuid,uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.admin_unenroll_student(uuid,uuid) FROM anon, public;

COMMIT;

-- =====================================================================
-- Rollback (run manually):
--   DROP FUNCTION IF EXISTS public.admin_unenroll_student(uuid,uuid);
--   DROP FUNCTION IF EXISTS public.admin_enroll_student(uuid,uuid);
--   DROP FUNCTION IF EXISTS public.admin_quiz_attempt_review(uuid);
--   DROP FUNCTION IF EXISTS public.admin_student_progress(uuid);
--   DROP FUNCTION IF EXISTS public.admin_student_overview(uuid);
--   DROP FUNCTION IF EXISTS public.admin_student_search(text,uuid,text,text,integer,text,text,integer,integer);
--   DROP TABLE IF EXISTS public.admin_student_notes;
-- =====================================================================
