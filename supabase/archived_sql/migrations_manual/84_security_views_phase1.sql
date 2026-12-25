-- Migration 84: security fix for security_definer_view / auth_users_exposed advisors.
-- Phase 1 (this file): Group A (11 unused views) revoke all from anon+authenticated.
--                      Group B: revoke anon only on 5 views; summaries_with_ratings
--                      KEEPS anon because public route /subjects/:subjectId uses it.
-- Phase 2 (pending approval): Group C view rewrites + Group D view rewrites,
--                      all_users_view/admin_list_view anon revoke.
-- Groups C+D SQL shown separately before applying.

-- ============ GROUP A: unused views — revoke all from anon + authenticated ============
revoke all on public.active_signed_urls from anon, authenticated;
revoke all on public.high_risk_students from anon, authenticated;
revoke all on public.quiz_performance_stats from anon, authenticated;
revoke all on public.student_full_profiles from anon, authenticated;
revoke all on public.students_with_last_alert from anon, authenticated;
revoke all on public.suspicious_video_activity from anon, authenticated;
revoke all on public.teacher_recommendations_stats from anon, authenticated;
revoke all on public.top_bandwidth_consumers from anon, authenticated;
revoke all on public.unread_alerts_with_student from anon, authenticated;
revoke all on public.video_completion_stats from anon, authenticated;
revoke all on public.video_notes_with_reactions from anon, authenticated;

-- ============ GROUP B: used views — revoke anon only ============
revoke all on public.weekly_leaderboard from anon;
revoke all on public.monthly_leaderboard from anon;
revoke all on public.all_time_leaderboard from anon;
revoke all on public.quizzes_with_ratings from anon;
revoke all on public.student_badges_detail from anon;
-- summaries_with_ratings: intentionally NOT revoked (public /subjects/:subjectId page)
