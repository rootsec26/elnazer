-- Rollback for 86a: restore anon/public read of analytics
create policy analytics_public_select on public.analytics
  for select to public using (true);
