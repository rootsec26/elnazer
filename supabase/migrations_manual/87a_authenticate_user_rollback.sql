-- Rollback for 87a: restore original authenticate_user ACL
-- original proacl: {=X/postgres,postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}
grant execute on function public.authenticate_user(text, text) to public, anon, authenticated, service_role;
