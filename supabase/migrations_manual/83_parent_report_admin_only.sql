-- ============================================================
-- Stage 2B: parent report links are ADMIN-ONLY.
-- Students get zero visibility; the feature is invisible to them.
-- ============================================================

-- 1) Students can no longer see ANY rows (admin policy stays).
drop policy if exists "students select own report links"
  on public.parent_report_links;

-- 2) Optional admin-entered label (name shown in the parent report).
alter table public.parent_report_links
  add column if not exists label text;

-- column grants are additive; token_hash remains excluded
grant select (label) on public.parent_report_links to authenticated;

-- 3) DROP the old overloads FIRST — CREATE OR REPLACE with a new
--    argument list would leave the student-callable version alive.
drop function if exists public.create_parent_report_link(uuid, integer);
drop function if exists public.revoke_parent_report_link(uuid);

-- 4) Admin-only create. p_student_id required, must be role='student'.
create function public.create_parent_report_link(
  p_student_id uuid,
  p_label      text    default null,
  p_ttl_days   integer default 90,
  p_force      boolean default false
) returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_token    text;
  v_hash     bytea;
  v_link     public.parent_report_links%rowtype;
  v_existing public.parent_report_links%rowtype;
begin
  if auth.uid() is null or not public.is_admin(auth.uid()) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  if p_student_id is null
     or not exists (select 1 from public.profiles p
                     where p.id = p_student_id and p.role = 'student') then
    return jsonb_build_object('ok', false, 'error', 'student_not_found');
  end if;

  -- serialize concurrent creates for the same student (double click /
  -- two admins at once) so two active links can never coexist
  perform pg_advisory_xact_lock(hashtext('parent_report_link:' || p_student_id::text));

  -- protect an already-working parent link unless admin forces rotation
  select * into v_existing
    from public.parent_report_links
   where student_id = p_student_id
     and revoked_at is null
     and expires_at > now()
   order by created_at desc
   limit 1;

  if v_existing.id is not null and not p_force then
    return jsonb_build_object(
      'ok', false,
      'error', 'active_link_exists',
      'existing', jsonb_build_object(
        'id',           v_existing.id,
        'expires_at',   v_existing.expires_at,
        'view_count',   v_existing.view_count,
        'last_viewed_at', v_existing.last_viewed_at
      )
    );
  end if;

  -- rotate: revoke any existing active links for this student
  update public.parent_report_links
     set revoked_at = now()
   where student_id = p_student_id
     and revoked_at is null;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  v_hash  := extensions.digest(v_token, 'sha256');

  insert into public.parent_report_links
         (student_id, token_hash, expires_at, label)
  values (p_student_id, v_hash,
          now() + make_interval(days => least(greatest(coalesce(p_ttl_days, 90), 1), 365)),
          nullif(left(btrim(coalesce(p_label, '')), 40), ''))
  returning * into v_link;

  return jsonb_build_object(
    'ok', true,
    'token',      v_token,
    'link_id',    v_link.id,
    'expires_at', v_link.expires_at
  );
end $$;

revoke all on function public.create_parent_report_link(uuid, text, integer, boolean)
  from public, anon;
grant execute on function public.create_parent_report_link(uuid, text, integer, boolean)
  to authenticated;

-- 5) Admin-only revoke; ok:false when nothing matched.
create function public.revoke_parent_report_link(p_link_id uuid)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_count integer;
begin
  if auth.uid() is null or not public.is_admin(auth.uid()) then
    return jsonb_build_object('ok', false);
  end if;

  update public.parent_report_links
     set revoked_at = now()
   where id = p_link_id
     and revoked_at is null;

  get diagnostics v_count = row_count;

  if v_count = 0 then
    return jsonb_build_object('ok', false);
  end if;

  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.revoke_parent_report_link(uuid) from public, anon;
grant execute on function public.revoke_parent_report_link(uuid) to authenticated;

-- 6) get_parent_report: same body, but first_name prefers the admin label.
--    active_days counts ANY analytics row (any tracked action = the student
--    was on the platform that day); content_views keeps action_type='view'.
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

  v_today      := (now() at time zone 'Africa/Cairo')::date;
  v_cur_start  := v_today - 6;
  v_cur_end    := v_today;
  v_prev_start := v_today - 13;
  v_prev_end   := v_today - 7;
  v_lower_bound := (v_prev_start::timestamp at time zone 'Africa/Cairo');

  -- label (admin-entered) wins; else first word of display_name; never email
  select coalesce(nullif(btrim(v_link.label), ''),
                  nullif(split_part(btrim(p.display_name), ' ', 1), '')),
         p.avatar_url, p.level, p.points, p.streak_days
    into v_first_name, v_avatar, v_level, v_points, v_streak
    from public.profiles p
   where p.id = v_link.student_id;

  select max(a.created_at) into v_last_active
    from public.analytics a
   where a.user_id = v_link.student_id;

  -- activity: active_days = distinct days with ANY analytics row;
  --           content_views = rows with action_type = 'view' only
  with a as (
    select (created_at at time zone 'Africa/Cairo')::date d,
           (action_type = 'view') is_view
      from public.analytics
     where user_id = v_link.student_id
       and created_at >= v_lower_bound
  )
  select jsonb_build_object(
    'active_days',        count(distinct d) filter (where d between v_cur_start and v_cur_end),
    'active_days_prev',   count(distinct d) filter (where d between v_prev_start and v_prev_end),
    'content_views',      count(*) filter (where is_view and d between v_cur_start and v_cur_end),
    'content_views_prev', count(*) filter (where is_view and d between v_prev_start and v_prev_end)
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
