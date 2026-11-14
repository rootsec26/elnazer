-- Migration 84 Step 0b: exact snapshot of current view grants (relacl).
-- Source: pg_class.relacl captured 2026-… before any revokes.
-- Run this file to restore the exact original ACLs (rollback for migration 84+).

-- Group A: unused views (revoked from anon + authenticated in migration 84)
revoke all on public.active_signed_urls from anon, authenticated;
grant all privileges on public.active_signed_urls to anon;
grant all privileges on public.active_signed_urls to authenticated;
grant all privileges on public.active_signed_urls to service_role;

revoke all on public.high_risk_students from anon, authenticated;
grant all privileges on public.high_risk_students to anon;
grant all privileges on public.high_risk_students to authenticated;
grant all privileges on public.high_risk_students to service_role;

revoke all on public.quiz_performance_stats from anon, authenticated;
grant all privileges on public.quiz_performance_stats to anon;
grant all privileges on public.quiz_performance_stats to authenticated;
grant all privileges on public.quiz_performance_stats to service_role;

-- student_full_profiles: authenticated originally had NO SELECT (awdDxtm)
revoke all on public.student_full_profiles from anon, authenticated;
grant all privileges on public.student_full_profiles to anon;
grant insert, update, delete, truncate, references, trigger on public.student_full_profiles to authenticated;
grant all privileges on public.student_full_profiles to service_role;

revoke all on public.students_with_last_alert from anon, authenticated;
grant all privileges on public.students_with_last_alert to anon;
grant all privileges on public.students_with_last_alert to authenticated;
grant all privileges on public.students_with_last_alert to service_role;

revoke all on public.suspicious_video_activity from anon, authenticated;
grant all privileges on public.suspicious_video_activity to anon;
grant all privileges on public.suspicious_video_activity to authenticated;
grant all privileges on public.suspicious_video_activity to service_role;

revoke all on public.teacher_recommendations_stats from anon, authenticated;
grant all privileges on public.teacher_recommendations_stats to anon;
grant all privileges on public.teacher_recommendations_stats to authenticated;
grant all privileges on public.teacher_recommendations_stats to service_role;

revoke all on public.top_bandwidth_consumers from anon, authenticated;
grant all privileges on public.top_bandwidth_consumers to anon;
grant all privileges on public.top_bandwidth_consumers to authenticated;
grant all privileges on public.top_bandwidth_consumers to service_role;

revoke all on public.unread_alerts_with_student from anon, authenticated;
grant all privileges on public.unread_alerts_with_student to anon;
grant all privileges on public.unread_alerts_with_student to authenticated;
grant all privileges on public.unread_alerts_with_student to service_role;

revoke all on public.video_completion_stats from anon, authenticated;
grant all privileges on public.video_completion_stats to anon;
grant all privileges on public.video_completion_stats to authenticated;
grant all privileges on public.video_completion_stats to service_role;

revoke all on public.video_notes_with_reactions from anon, authenticated;
grant all privileges on public.video_notes_with_reactions to anon;
grant all privileges on public.video_notes_with_reactions to authenticated;
grant all privileges on public.video_notes_with_reactions to service_role;

-- Group B: used views, anon revoked only (authenticated keeps all)
revoke all on public.weekly_leaderboard from anon;
grant all privileges on public.weekly_leaderboard to anon;
revoke all on public.monthly_leaderboard from anon;
grant all privileges on public.monthly_leaderboard to anon;
revoke all on public.all_time_leaderboard from anon;
grant all privileges on public.all_time_leaderboard to anon;
revoke all on public.quizzes_with_ratings from anon;
grant all privileges on public.quizzes_with_ratings to anon;
revoke all on public.student_badges_detail from anon;
grant all privileges on public.student_badges_detail to anon;

-- summaries_with_ratings keeps anon (public route /subjects/:subjectId uses it)

-- Group D: auth.users views — anon revoked; authenticated kept pending view rewrite
revoke all on public.all_users_view from anon;
grant all privileges on public.all_users_view to anon;
revoke all on public.admin_list_view from anon;
grant all privileges on public.admin_list_view to anon;

-- Group C: student-data views — anon revoked; authenticated kept pending view rewrite
revoke all on public.student_notes_summary from anon;
grant all privileges on public.student_notes_summary to anon;
revoke all on public.student_recommendations_enriched from anon;
grant all privileges on public.student_recommendations_enriched to anon;
revoke all on public.teacher_alerts_summary from anon;
grant all privileges on public.teacher_alerts_summary to anon;
revoke all on public.content_analytics from anon;
grant all privileges on public.content_analytics to anon;
