-- Rollback for 86c: restore original ACLs (PUBLIC + anon + authenticated + service_role =X)
grant execute on function public.get_platform_summary() to public, anon, authenticated, service_role;
grant execute on function public.get_admin_analytics_summary() to public, anon, authenticated, service_role;
grant execute on function public.get_banned_users_list() to public, anon, authenticated, service_role;
grant execute on function public.decrypt_sensitive_data(text, text) to public, anon, authenticated, service_role;
grant execute on function public.get_decrypted_note(uuid, uuid) to public, anon, authenticated, service_role;
grant execute on function public.get_recent_admin_actions(uuid, integer) to public, anon, authenticated, service_role;
grant execute on function public.get_record_audit_log(text, uuid, integer) to public, anon, authenticated, service_role;
grant execute on function public.get_recent_audit_entries(text, integer) to public, anon, authenticated, service_role;
grant execute on function public.get_platform_analytics() to public, anon, authenticated, service_role;
grant execute on function public.get_all_students_for_selection() to public, anon, authenticated, service_role;
grant execute on function public.get_all_banned_students() to public, anon, authenticated, service_role;
grant execute on function public.get_quiz_detailed_results(uuid) to public, anon, authenticated, service_role;
grant execute on function public.get_daily_user_activity(date) to public, anon, authenticated, service_role;
grant execute on function public.get_all_courses_progress() to public, anon, authenticated, service_role;
grant execute on function public.get_financial_dashboard_stats() to public, anon, authenticated, service_role;
grant execute on function public.flush_student_sessions(uuid) to public, anon, authenticated, service_role;
