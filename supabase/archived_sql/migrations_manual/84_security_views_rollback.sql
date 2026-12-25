-- Rollback for migration 84 (84_security_views_phase1_revoke_unused_and_anon
-- + 84b_security_views_revoke_anon_remaining).
-- Restores the EXACT original relacl captured in 84_views_grants_snapshot.sql.
-- student_full_profiles.authenticated originally had NO SELECT privilege.

-- Group A: unused views — restore anon + authenticated
revoke all on public.active_signed_urls from anon, authenticated;
grant all privileges on public.active_signed_urls to anon, authenticated;

revoke all on public.high_risk_students from anon, authenticated;
grant all privileges on public.high_risk_students to anon, authenticated;

revoke all on public.quiz_performance_stats from anon, authenticated;
grant all privileges on public.quiz_performance_stats to anon, authenticated;

revoke all on public.student_full_profiles from anon, authenticated;
grant all privileges on public.student_full_profiles to anon;
grant insert, update, delete, truncate, references, trigger on public.student_full_profiles to authenticated;

revoke all on public.students_with_last_alert from anon, authenticated;
grant all privileges on public.students_with_last_alert to anon, authenticated;

revoke all on public.suspicious_video_activity from anon, authenticated;
grant all privileges on public.suspicious_video_activity to anon, authenticated;

revoke all on public.teacher_recommendations_stats from anon, authenticated;
grant all privileges on public.teacher_recommendations_stats to anon, authenticated;

revoke all on public.top_bandwidth_consumers from anon, authenticated;
grant all privileges on public.top_bandwidth_consumers to anon, authenticated;

revoke all on public.unread_alerts_with_student from anon, authenticated;
grant all privileges on public.unread_alerts_with_student to anon, authenticated;

revoke all on public.video_completion_stats from anon, authenticated;
grant all privileges on public.video_completion_stats to anon, authenticated;

revoke all on public.video_notes_with_reactions from anon, authenticated;
grant all privileges on public.video_notes_with_reactions to anon, authenticated;

revoke all on public.content_analytics from anon, authenticated;
grant all privileges on public.content_analytics to anon, authenticated;

-- Group B: restore anon on the 5 revoked leaderboards/content views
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

-- Remaining views: restore anon (summaries_with_ratings was never revoked)
revoke all on public.all_users_view from anon;
grant all privileges on public.all_users_view to anon;

revoke all on public.admin_list_view from anon;
grant all privileges on public.admin_list_view to anon;

revoke all on public.student_notes_summary from anon;
grant all privileges on public.student_notes_summary to anon;

revoke all on public.student_recommendations_enriched from anon;
grant all privileges on public.student_recommendations_enriched to anon;

revoke all on public.teacher_alerts_summary from anon;
grant all privileges on public.teacher_alerts_summary to anon;
