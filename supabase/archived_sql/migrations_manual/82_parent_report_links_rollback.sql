-- ROLLBACK for 82_parent_report_links.sql
-- Drops the 3 RPCs and the parent_report_links table.
-- Safe to run only if no other objects depend on them.

drop function if exists public.get_parent_report(text);
drop function if exists public.revoke_parent_report_link(uuid);
drop function if exists public.create_parent_report_link(uuid, integer);

drop table if exists public.parent_report_links;

drop index if exists public.idx_analytics_user_created;
