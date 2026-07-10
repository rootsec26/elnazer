-- ============================================================================
-- PRODUCTION CLEANUP: Delete All Test Student Accounts (Robust Version)
-- Retain ONLY the 3 core administrative users
-- ============================================================================
-- KEEP these UIDs (everything else will be deleted):
--   'd45c444e-b60a-498e-a4c0-f35c270a1773'  — MrMuhammad Abdulnab (Super Admin)
--   '6e0d1088-6beb-4346-b1d0-72e045234197'  — Najiah Mustafa (Super Admin)
--   'e53a8197-e175-4879-88b7-8e3ac15fd1cb'  — Ashraf Omar (Developer/Admin)
--
-- This version uses PL/pgSQL existence checks so missing tables won't fail.
-- Run this first to add missing columns for the audit trigger:
--   ALTER TABLE public.security_events
--     ADD COLUMN IF NOT EXISTS event_type TEXT,
--     ADD COLUMN IF NOT EXISTS details JSONB,
--     ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_safe UUID[] := ARRAY['d45c444e-b60a-498e-a4c0-f35c270a1773','6e0d1088-6beb-4346-b1d0-72e045234197','e53a8197-e175-4879-88b7-8e3ac15fd1cb'];
  v_tbl TEXT;
BEGIN

  -- ======================== user_id FK ========================
  FOREACH v_tbl IN ARRAY ARRAY[
    'assistant_messages','analytics','audit_logs','user_roles','student_details',
    'user_passwords','student_profiles','password_history','user_sessions',
    'watermark_sessions','login_attempts','security_alerts','user_devices',
    'ai_monitoring_logs','password_reset_tokens','content_progress',
    'notification_preferences','notification_device_tokens','student_mistakes',
    'summaries','quizzes','quiz_attempts','reviews','chat_participants',
    'notifications','admins'
  ] LOOP
    BEGIN
      EXECUTE format('DELETE FROM public.%I WHERE user_id NOT IN (SELECT unnest($1))', v_tbl) USING v_safe;
      RAISE NOTICE 'OK: public.% (user_id)', v_tbl;
    EXCEPTION WHEN undefined_table THEN
      RAISE NOTICE 'SKIP: public.% (not found)', v_tbl;
    WHEN undefined_column THEN
      RAISE NOTICE 'SKIP: public.% (column missing)', v_tbl;
    END;
  END LOOP;

  -- ======================== id FK (profiles) ========================
  BEGIN
    EXECUTE format('DELETE FROM public.profiles WHERE id NOT IN (SELECT unnest($1))') USING v_safe;
    RAISE NOTICE 'OK: public.profiles (id)';
  EXCEPTION WHEN undefined_table THEN
    RAISE NOTICE 'SKIP: public.profiles (not found)';
  WHEN undefined_column THEN
    RAISE NOTICE 'SKIP: public.profiles (column missing)';
  END;

  -- ======================== student_id FK ========================
  FOREACH v_tbl IN ARRAY ARRAY[
    'enrollments','teacher_alerts','student_analytics','student_recommendations',
    'quiz_error_analysis','lecture_progress','student_quiz_history',
    'student_achievements','student_badges','leaderboard_entries',
    'leaderboard_cache','gamification_activity','video_notes',
    'video_note_reactions','student_weak_points','student_strengths',
    'quiz_performance_history','student_glossary_history',
    'student_terms_acceptance','student_bans','account_logout_tracking',
    'lecture_code_attempts','device_switch_tracking','lecture_codes',
    'lecture_access_logs','secret_room_codes','secret_room_entries',
    'access_codes'
  ] LOOP
    BEGIN
      EXECUTE format('DELETE FROM public.%I WHERE student_id NOT IN (SELECT unnest($1))', v_tbl) USING v_safe;
      RAISE NOTICE 'OK: public.% (student_id)', v_tbl;
    EXCEPTION WHEN undefined_table THEN
      RAISE NOTICE 'SKIP: public.% (not found)', v_tbl;
    WHEN undefined_column THEN
      RAISE NOTICE 'SKIP: public.% (column missing)', v_tbl;
    END;
  END LOOP;

  -- ======================== created_by FK ========================
  FOREACH v_tbl IN ARRAY ARRAY[
    'news','appeals','chats','secret_room_content',
    'secret_tips','secret_videos','secret_quizzes','secret_documents'
  ] LOOP
    BEGIN
      EXECUTE format('DELETE FROM public.%I WHERE created_by NOT IN (SELECT unnest($1))', v_tbl) USING v_safe;
      RAISE NOTICE 'OK: public.% (created_by)', v_tbl;
    EXCEPTION WHEN undefined_table THEN
      RAISE NOTICE 'SKIP: public.% (not found)', v_tbl;
    WHEN undefined_column THEN
      RAISE NOTICE 'SKIP: public.% (column missing)', v_tbl;
    END;
  END LOOP;

  -- ======================== instructor_id FK ========================
  BEGIN
    EXECUTE format('DELETE FROM public.courses WHERE instructor_id NOT IN (SELECT unnest($1))') USING v_safe;
    RAISE NOTICE 'OK: public.courses (instructor_id)';
  EXCEPTION WHEN undefined_table THEN
    RAISE NOTICE 'SKIP: public.courses (not found)';
  WHEN undefined_column THEN
    RAISE NOTICE 'SKIP: public.courses (column missing)';
  END;

  -- ======================== teacher_id FK ========================
  FOREACH v_tbl IN ARRAY ARRAY['teacher_alerts','student_analytics','student_recommendations'] LOOP
    BEGIN
      EXECUTE format('DELETE FROM public.%I WHERE teacher_id NOT IN (SELECT unnest($1))', v_tbl) USING v_safe;
      RAISE NOTICE 'OK: public.% (teacher_id)', v_tbl;
    EXCEPTION WHEN undefined_table THEN
      RAISE NOTICE 'SKIP: public.% (not found)', v_tbl;
    WHEN undefined_column THEN
      RAISE NOTICE 'SKIP: public.% (column missing)', v_tbl;
    END;
  END LOOP;

  -- ======================== sender_id FK ========================
  BEGIN
    EXECUTE format('DELETE FROM public.messages WHERE sender_id NOT IN (SELECT unnest($1))') USING v_safe;
    RAISE NOTICE 'OK: public.messages (sender_id)';
  EXCEPTION WHEN undefined_table THEN
    RAISE NOTICE 'SKIP: public.messages (not found)';
  WHEN undefined_column THEN
    RAISE NOTICE 'SKIP: public.messages (column missing)';
  END;

  -- ======================== reviewed_by / resolved_by FK ========================
  BEGIN
    EXECUTE format('DELETE FROM public.appeals WHERE reviewed_by NOT IN (SELECT unnest($1))') USING v_safe;
    RAISE NOTICE 'OK: public.appeals (reviewed_by)';
  EXCEPTION WHEN undefined_table THEN
    RAISE NOTICE 'SKIP: public.appeals (not found)';
  WHEN undefined_column THEN
    RAISE NOTICE 'SKIP: public.appeals (column missing)';
  END;
  BEGIN
    EXECUTE format('DELETE FROM public.security_alerts WHERE resolved_by NOT IN (SELECT unnest($1))') USING v_safe;
    RAISE NOTICE 'OK: public.security_alerts (resolved_by)';
  EXCEPTION WHEN undefined_table THEN
    RAISE NOTICE 'SKIP: public.security_alerts (not found)';
  WHEN undefined_column THEN
    RAISE NOTICE 'SKIP: public.security_alerts (column missing)';
  END;

  -- ======================== OR-condition multi-column FK ========================
  BEGIN
    EXECUTE format('DELETE FROM public.lecture_violations WHERE offender_student_id NOT IN (SELECT unnest($1)) OR victim_student_id NOT IN (SELECT unnest($1))') USING v_safe, v_safe;
    RAISE NOTICE 'OK: public.lecture_violations';
  EXCEPTION WHEN undefined_table THEN
    RAISE NOTICE 'SKIP: public.lecture_violations (not found)';
  WHEN undefined_column THEN
    RAISE NOTICE 'SKIP: public.lecture_violations (column missing)';
  END;
  BEGIN
    EXECUTE format('DELETE FROM public.admin_invitations WHERE invited_by NOT IN (SELECT unnest($1)) OR accepted_by NOT IN (SELECT unnest($1))') USING v_safe, v_safe;
    RAISE NOTICE 'OK: public.admin_invitations';
  EXCEPTION WHEN undefined_table THEN
    RAISE NOTICE 'SKIP: public.admin_invitations (not found)';
  WHEN undefined_column THEN
    RAISE NOTICE 'SKIP: public.admin_invitations (column missing)';
  END;

  -- ======================== single-column other FKs ========================
  BEGIN
    EXECUTE format('DELETE FROM public.access_code_verifications WHERE attempted_by_id NOT IN (SELECT unnest($1))') USING v_safe;
    RAISE NOTICE 'OK: public.access_code_verifications';
  EXCEPTION WHEN undefined_table THEN
    RAISE NOTICE 'SKIP: public.access_code_verifications (not found)';
  WHEN undefined_column THEN
    RAISE NOTICE 'SKIP: public.access_code_verifications (column missing)';
  END;
  BEGIN
    EXECUTE format('DELETE FROM public.course_access_codes WHERE used_by NOT IN (SELECT unnest($1))') USING v_safe;
    RAISE NOTICE 'OK: public.course_access_codes';
  EXCEPTION WHEN undefined_table THEN
    RAISE NOTICE 'SKIP: public.course_access_codes (not found)';
  WHEN undefined_column THEN
    RAISE NOTICE 'SKIP: public.course_access_codes (column missing)';
  END;
  BEGIN
    EXECUTE format('DELETE FROM public.secret_room_codes WHERE generated_by NOT IN (SELECT unnest($1))') USING v_safe;
    RAISE NOTICE 'OK: public.secret_room_codes (generated_by)';
  EXCEPTION WHEN undefined_table THEN
    RAISE NOTICE 'SKIP: public.secret_room_codes (generated_by)';
  WHEN undefined_column THEN
    RAISE NOTICE 'SKIP: public.secret_room_codes (generated_by column missing)';
  END;
  BEGIN
    EXECUTE format('DELETE FROM public.access_codes WHERE generated_by NOT IN (SELECT unnest($1))') USING v_safe;
    RAISE NOTICE 'OK: public.access_codes (generated_by)';
  EXCEPTION WHEN undefined_table THEN
    RAISE NOTICE 'SKIP: public.access_codes (generated_by)';
  WHEN undefined_column THEN
    RAISE NOTICE 'SKIP: public.access_codes (generated_by column missing)';
  END;
  BEGIN
    EXECUTE format('DELETE FROM public.notification_batches WHERE sent_by NOT IN (SELECT unnest($1))') USING v_safe;
    RAISE NOTICE 'OK: public.notification_batches';
  EXCEPTION WHEN undefined_table THEN
    RAISE NOTICE 'SKIP: public.notification_batches (not found)';
  WHEN undefined_column THEN
    RAISE NOTICE 'SKIP: public.notification_batches (column missing)';
  END;
  BEGIN
    EXECUTE format('DELETE FROM public.admin_security_audit_trail WHERE admin_id NOT IN (SELECT unnest($1))') USING v_safe;
    RAISE NOTICE 'OK: public.admin_security_audit_trail';
  EXCEPTION WHEN undefined_table THEN
    RAISE NOTICE 'SKIP: public.admin_security_audit_trail (not found)';
  WHEN undefined_column THEN
    RAISE NOTICE 'SKIP: public.admin_security_audit_trail (column missing)';
  END;

END $$;

-- ============================================================================
-- STEP 2: Delete from auth.users
-- CASCADE will automatically clean any remaining child rows.
-- ============================================================================
DELETE FROM auth.users WHERE id NOT IN ('d45c444e-b60a-498e-a4c0-f35c270a1773','6e0d1088-6beb-4346-b1d0-72e045234197','e53a8197-e175-4879-88b7-8e3ac15fd1cb');

-- ============================================================================
COMMIT;
