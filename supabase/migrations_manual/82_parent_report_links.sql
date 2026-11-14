-- ============================================================
-- Parent Report Links (Stage 1: DB only)
-- Shareable, revocable, expiring read-only progress report links
-- for parents. Raw token is returned once; only SHA-256 hash stored.
-- ============================================================

create table if not exists public.parent_report_links (
  id             uuid primary key default gen_random_uuid(),
  student_id     uuid not null references auth.users(id) on delete cascade,
  token_hash     bytea not null,
  created_at     timestamptz not null default now(),
  expires_at     timestamptz not null,
  revoked_at     timestamptz,
  last_viewed_at timestamptz,
  view_count     integer not null default 0
);

create unique index if not exists parent_report_links_token_hash_key
  on public.parent_report_links (token_hash);

create index if not exists parent_report_links_student_active_idx
  on public.parent_report_links (student_id)
  where revoked_at is null;

alter table public.parent_report_links enable row level security;

-- Supabase default privileges grant ALL to anon/authenticated on new
-- tables, so revoke first, then grant back SELECT on safe columns only
-- (token_hash intentionally excluded).
revoke all on public.parent_report_links from anon, authenticated;

grant select (id, student_id, created_at, expires_at, revoked_at,
              last_viewed_at, view_count)
  on public.parent_report_links to authenticated;

-- Students see only their own links; admins see all.
create policy "students select own report links"
  on public.parent_report_links for select
  using (student_id = auth.uid());

create policy "admins select all report links"
  on public.parent_report_links for select
  using (public.is_admin(auth.uid()));

-- Composite index for per-student activity window scans
create index if not exists idx_analytics_user_created
  on public.analytics (user_id, created_at);

-- ============================================================
-- create_parent_report_link: authenticated; rotates (revokes old)
-- ============================================================
create or replace function public.create_parent_report_link(
  p_student_id uuid default null,
  p_ttl_days   integer default 90
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_student uuid;
  v_token   text;
  v_hash    bytea;
  v_link    public.parent_report_links%rowtype;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;

  v_student := coalesce(p_student_id, auth.uid());

  -- students can only create for themselves; admins may create for anyone
  if v_student is distinct from auth.uid()
     and not public.is_admin(auth.uid()) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  -- rotate: revoke any existing active links for this student
  update public.parent_report_links
     set revoked_at = now()
   where student_id = v_student
     and revoked_at is null;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');  -- 64 hex chars
  v_hash  := extensions.digest(v_token, 'sha256');

  insert into public.parent_report_links (student_id, token_hash, expires_at)
  values (
    v_student,
    v_hash,
    now() + make_interval(days => least(greatest(coalesce(p_ttl_days, 90), 1), 365))
  )
  returning * into v_link;

  -- raw token is returned exactly once; only the hash is stored
  return jsonb_build_object(
    'ok', true,
    'token', v_token,
    'url', '/parent-report/' || v_token,
    'expires_at', v_link.expires_at
  );
end $$;

revoke all on function public.create_parent_report_link(uuid, integer) from public, anon;
grant execute on function public.create_parent_report_link(uuid, integer) to authenticated;

-- ============================================================
-- revoke_parent_report_link: owner or admin; ok:false if no match
-- ============================================================
create or replace function public.revoke_parent_report_link(p_link_id uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_count integer;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false);
  end if;

  update public.parent_report_links l
     set revoked_at = now()
   where l.id = p_link_id
     and l.revoked_at is null
     and (l.student_id = auth.uid() or public.is_admin(auth.uid()));

  get diagnostics v_count = row_count;

  if v_count = 0 then
    return jsonb_build_object('ok', false);
  end if;

  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.revoke_parent_report_link(uuid) from public, anon;
grant execute on function public.revoke_parent_report_link(uuid) to authenticated;

-- ============================================================
-- get_parent_report: public, anon-callable, safe fields only.
-- Identical {"ok": false} for invalid / expired / revoked tokens.
-- Day/week boundaries use Africa/Cairo.
-- ============================================================
create or replace function public.get_parent_report(p_token text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_link        record;
  v_first_name  text;
  v_avatar      text;
  v_level       integer;
  v_points      integer;
  v_streak      integer;
  v_last_active timestamptz;
  v_today       date;
  v_cur_start   date;
  v_cur_end     date;
  v_prev_start  date;
  v_prev_end    date;
  v_lower_bound timestamptz;
  m jsonb;
begin
  select * into v_link
    from public.parent_report_links
   where token_hash = extensions.digest(coalesce(p_token, ''), 'sha256')
     and revoked_at is null
     and expires_at > now();

  if not found then
    return jsonb_build_object('ok', false);
  end if;

  update public.parent_report_links
     set last_viewed_at = now(),
         view_count = view_count + 1
   where id = v_link.id;

  -- Cairo-day boundaries: last 7 days vs previous 7 days
  v_today      := (now() at time zone 'Africa/Cairo')::date;
  v_cur_start  := v_today - 6;
  v_cur_end    := v_today;
  v_prev_start := v_today - 13;
  v_prev_end   := v_today - 7;
  v_lower_bound := (v_prev_start::timestamp at time zone 'Africa/Cairo');

  -- student display: FIRST WORD of display_name only, never email parts
  select nullif(split_part(btrim(p.display_name), ' ', 1), ''),
         p.avatar_url, p.level, p.points, p.streak_days
    into v_first_name, v_avatar, v_level, v_points, v_streak
    from public.profiles p
   where p.id = v_link.student_id;

  select max(a.created_at) into v_last_active
    from public.analytics a
   where a.user_id = v_link.student_id;

  -- ---- metrics (each: current 7d, previous 7d) ----

  -- activity: active days + content views (action_type = 'view' only)
  with a as (
    select (created_at at time zone 'Africa/Cairo')::date d
      from public.analytics
     where user_id = v_link.student_id
       and action_type = 'view'
       and created_at >= v_lower_bound
  )
  select jsonb_build_object(
    'active_days',        count(distinct d) filter (where d between v_cur_start and v_cur_end),
    'active_days_prev',   count(distinct d) filter (where d between v_prev_start and v_prev_end),
    'content_views',      count(*) filter (where d between v_cur_start and v_cur_end),
    'content_views_prev', count(*) filter (where d between v_prev_start and v_prev_end)
  ) into m from a;

  -- quiz attempts (finished only) + avg score %
  -- NOTE: quiz_attempts.percentage_score is never written by the app,
  -- so we use the same formula QuizResultPage uses: score/total*100.
  with q as (
    select (finished_at at time zone 'Africa/Cairo')::date d,
           least(100.0, 100.0 * score / nullif(total_questions, 0)) pct
      from public.quiz_attempts
     where user_id = v_link.student_id
       and finished_at is not null
       and finished_at >= v_lower_bound
  )
  select m || jsonb_build_object(
    'quiz_attempts',       count(*) filter (where d between v_cur_start and v_cur_end),
    'quiz_attempts_prev',  count(*) filter (where d between v_prev_start and v_prev_end),
    'quiz_avg_score',      coalesce(round(avg(pct) filter (where d between v_cur_start and v_cur_end), 1), 0),
    'quiz_avg_score_prev', coalesce(round(avg(pct) filter (where d between v_prev_start and v_prev_end), 1), 0)
  ) into m from q;

  -- completed content items (videos/quizzes/files marked complete)
  with c as (
    select (completed_at at time zone 'Africa/Cairo')::date d
      from public.content_progress
     where user_id = v_link.student_id
       and is_completed
       and completed_at >= v_lower_bound
  )
  select m || jsonb_build_object(
    'items_completed',      count(*) filter (where d between v_cur_start and v_cur_end),
    'items_completed_prev', count(*) filter (where d between v_prev_start and v_prev_end)
  ) into m from c;

  -- videos: distinct videos opened / completed (one row per play session;
  -- watch_duration_seconds is unreliable -> not reported)
  with v as (
    select (accessed_at at time zone 'Africa/Cairo')::date d,
           content_id,
           coalesce(completed_watch, false) done
      from public.video_access_logs
     where user_id = v_link.student_id
       and accessed_at >= v_lower_bound
  )
  select m || jsonb_build_object(
    'video_views',           count(distinct content_id) filter (where d between v_cur_start and v_cur_end),
    'video_views_prev',      count(distinct content_id) filter (where d between v_prev_start and v_prev_end),
    'videos_completed',      count(distinct content_id) filter (where d between v_cur_start and v_cur_end and done),
    'videos_completed_prev', count(distinct content_id) filter (where d between v_prev_start and v_prev_end and done)
  ) into m from v;

  -- Aura AI tutor sessions (count only, never any chat content)
  with s as (
    select (created_at at time zone 'Africa/Cairo')::date d
      from public.aura_sessions
     where user_id = v_link.student_id
       and created_at >= v_lower_bound
  )
  select m || jsonb_build_object(
    'aura_sessions',      count(*) filter (where d between v_cur_start and v_cur_end),
    'aura_sessions_prev', count(*) filter (where d between v_prev_start and v_prev_end)
  ) into m from s;

  if m is null then m := '{}'::jsonb; end if;

  return jsonb_build_object(
    'ok', true,
    'student', jsonb_build_object(
      'first_name',  v_first_name,
      'avatar_url',  v_avatar,
      'level',       coalesce(v_level, 1),
      'points',      coalesce(v_points, 0),
      'streak_days', coalesce(v_streak, 0)
    ),
    'period', jsonb_build_object(
      'current_start',  v_cur_start,
      'current_end',    v_cur_end,
      'previous_start', v_prev_start,
      'previous_end',   v_prev_end
    ),
    'last_active_at', v_last_active,
    'metrics', m
  );
end $$;

revoke all on function public.get_parent_report(text) from public;
grant execute on function public.get_parent_report(text) to anon, authenticated;
