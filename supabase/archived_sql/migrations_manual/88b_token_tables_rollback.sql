-- Rollback for 88b: restore grants + dropped policies on the 3 locked tables.
-- Original relacl for all three: {postgres=arwdDxtm/postgres,anon=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}
grant all privileges on public.signed_url_tokens to anon, authenticated;
grant all privileges on public.access_code_verifications to anon, authenticated;
grant all privileges on public.api_rate_limits to anon, authenticated;

create policy "Signed URL tokens: System only" on public.signed_url_tokens
  for all to public using (true);
create policy "Access code verifications: System only" on public.access_code_verifications
  for all to public using (true);
create policy "Rate limits: Service role manage" on public.api_rate_limits
  for all to public using (true);
