-- Rollback for 88a: restore admin_sessions grants/policies + 5 function EXECUTE grants.
-- Original relacl: {postgres=arwdDxtm/postgres,anon=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}
-- Original proacl (all 5): {=X/postgres,postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}

grant all privileges on public.admin_sessions to anon, authenticated;

create policy "Admin sessions: System manage" on public.admin_sessions
  for all to public using (true);
create policy "Admin sessions: Admin read own" on public.admin_sessions
  for select to public using (auth.uid() = admin_id);

grant execute on function public.create_admin_session(uuid, text, inet, text, integer) to public, anon, authenticated, service_role;
grant execute on function public.update_admin_session_activity(text, integer) to public, anon, authenticated, service_role;
grant execute on function public.check_admin_session_timeout(text) to public, anon, authenticated, service_role;
grant execute on function public.invalidate_admin_session(text) to public, anon, authenticated, service_role;
grant execute on function public.cleanup_expired_admin_sessions() to public, anon, authenticated, service_role;
