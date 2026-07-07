-- =============================================================================
-- Performance Indexes for Masar X
-- Generated: 2026-07-07
-- Purpose: Accelerate Supabase queries and Row Level Security (RLS) evaluation
--
-- IMPORTANT: This file assumes standard Supabase schema conventions. If your
-- actual database uses different column names (e.g., "student_id" vs "user_id"),
-- adjust the column names below before running.
-- =============================================================================

-- PROFILES TABLE
CREATE INDEX IF NOT EXISTS idx_profiles_id ON public.profiles(id);
CREATE INDEX IF NOT EXISTS idx_profiles_created_at ON public.profiles(created_at DESC);

-- NEWS TABLE
CREATE INDEX IF NOT EXISTS idx_news_created_at ON public.news(created_at DESC);

-- SUMMARIES TABLE
CREATE INDEX IF NOT EXISTS idx_summaries_status ON public.summaries(status);

-- QUIZZES TABLE
CREATE INDEX IF NOT EXISTS idx_quizzes_status ON public.quizzes(status);

-- QUIZ_ATTEMPTS
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_finished ON public.quiz_attempts(finished_at DESC);

-- VIDEO_PROGRESS
CREATE INDEX IF NOT EXISTS idx_video_progress_completed ON public.video_progress(is_completed);

-- REVIEWS
CREATE INDEX IF NOT EXISTS idx_reviews_summary ON public.reviews(summary_id);
CREATE INDEX IF NOT EXISTS idx_reviews_quiz ON public.reviews(quiz_id);

-- MESSAGES
CREATE INDEX IF NOT EXISTS idx_messages_created ON public.messages(chat_id, created_at DESC);

-- =============================================================================
-- OPTIONAL: Uncomment and adjust column names after verifying your schema
-- =============================================================================

-- Run this first to discover your actual column names:
--   SELECT table_name, column_name FROM information_schema.columns
--   WHERE table_schema = 'public' AND table_name IN ('profiles','news','summaries','quizzes','quiz_attempts','video_progress','analytics','notifications','enrollments','security_alerts','chat_participants');

-- Then uncomment and adjust:
-- CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
-- CREATE INDEX IF NOT EXISTS idx_profiles_academic_level ON public.profiles(academic_level);
-- CREATE INDEX IF NOT EXISTS idx_news_filters ON public.news(subject, department, "year", created_at DESC);
-- CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user ON public.quiz_attempts(user_id, finished_at DESC);
-- CREATE INDEX IF NOT EXISTS idx_video_progress_user ON public.video_progress(user_id);
-- CREATE INDEX IF NOT EXISTS idx_analytics_user_action ON public.analytics(user_id, action_type, content_type);
-- CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, read, created_at DESC);
-- CREATE INDEX IF NOT EXISTS idx_enrollments_user ON public.enrollments(user_id);
-- CREATE INDEX IF NOT EXISTS idx_enrollments_course ON public.enrollments(course_id);
-- CREATE INDEX IF NOT EXISTS idx_security_alerts_user ON public.security_alerts(user_id, created_at DESC);
-- CREATE INDEX IF NOT EXISTS idx_access_codes_code ON public.access_codes(code);
-- CREATE INDEX IF NOT EXISTS idx_chat_participants_user ON public.chat_participants(user_id);
-- CREATE INDEX IF NOT EXISTS idx_chat_participants_chat ON public.chat_participants(chat_id);
