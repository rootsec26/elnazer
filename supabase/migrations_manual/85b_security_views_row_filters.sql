-- Migration 85b: row-level filters inside 5 SECURITY DEFINER views.
-- No service_role bypass: grep confirmed NO edge function / server code reads these views.
-- Original def_md5 (pg_get_viewdef) saved for rollback verification:
--   admin_list_view            04e6b3a7b68b89ac4de8bb00c007615e
--   all_users_view             4870bd176fb800f484e1752e811c2466
--   student_notes_summary      862bd4216f9e6306271a6d42f8410e30
--   student_recommendations_enriched d4b39953c7a37948be96e95c52958afc
--   teacher_alerts_summary     207871b825e8a7f0ccd7267bc093d303

-- ============ all_users_view: admins only ============
create or replace view public.all_users_view as
SELECT u.id AS user_id, u.email, u.created_at AS registered_at,
       u.last_sign_in_at,
       (u.email_confirmed_at IS NOT NULL) AS is_email_confirmed,
       COALESCE(a.role, 'student'::text) AS user_role,
       (a.user_id IS NOT NULL) AS is_admin,
       CASE WHEN (u.id = '1c87ba98-0e81-4cea-b327-d5a6ab426f54'::uuid) THEN true ELSE false END AS is_protected_super_admin,
       COALESCE(sp.first_name, (u.raw_user_meta_data ->> 'first_name'::text), ''::text) AS first_name,
       COALESCE(sp.last_name, (u.raw_user_meta_data ->> 'last_name'::text), ''::text) AS last_name,
       COALESCE(sp.student_phone, (u.raw_user_meta_data ->> 'phone'::text), ''::text) AS phone,
       COALESCE(sp.academic_level, (u.raw_user_meta_data ->> 'academic_level'::text), ''::text) AS academic_level,
       COALESCE((u.raw_user_meta_data ->> 'os'::text), ''::text) AS os,
       COALESCE((u.raw_user_meta_data ->> 'browser'::text), ''::text) AS browser,
       COALESCE((u.raw_user_meta_data ->> 'device_type'::text), ''::text) AS device_type,
       COALESCE((u.raw_user_meta_data ->> 'screen_resolution'::text), ''::text) AS screen_resolution,
       COALESCE((u.raw_user_meta_data ->> 'client_lang'::text), ''::text) AS client_lang,
       COALESCE((u.raw_user_meta_data ->> 'timezone'::text), ''::text) AS timezone,
       COALESCE((u.raw_user_meta_data ->> 'user_agent'::text), ''::text) AS user_agent,
       (NULLIF((u.raw_user_meta_data ->> 'cpu_cores'::text), ''::text))::integer AS cpu_cores,
       (NULLIF((u.raw_user_meta_data ->> 'device_memory'::text), ''::text))::numeric(4,1) AS device_memory,
       COALESCE((u.raw_user_meta_data ->> 'gpu_renderer'::text), ''::text) AS gpu_renderer,
       COALESCE((u.raw_user_meta_data ->> 'available_resolution'::text), ''::text) AS available_resolution,
       (NULLIF((u.raw_user_meta_data ->> 'device_pixel_ratio'::text), ''::text))::numeric(3,1) AS device_pixel_ratio,
       COALESCE((u.raw_user_meta_data ->> 'color_depth'::text), ''::text) AS color_depth,
       COALESCE((u.raw_user_meta_data ->> 'network_effective_type'::text), ''::text) AS network_effective_type,
       COALESCE((u.raw_user_meta_data ->> 'ip_address'::text), ''::text) AS ip_address,
       COALESCE((u.raw_user_meta_data ->> 'ip_city'::text), ''::text) AS ip_city,
       COALESCE((u.raw_user_meta_data ->> 'ip_region'::text), ''::text) AS ip_region,
       COALESCE((u.raw_user_meta_data ->> 'ip_isp'::text), ''::text) AS ip_isp
FROM auth.users u
  LEFT JOIN admins a ON u.id = a.user_id
  LEFT JOIN student_profiles sp ON u.id = sp.user_id
WHERE public.is_admin(auth.uid())
ORDER BY
  CASE
    WHEN (u.id = '1c87ba98-0e81-4cea-b327-d5a6ab426f54'::uuid) THEN 0
    WHEN (a.role = 'super_admin'::text) THEN 1
    WHEN (a.role = 'admin'::text) THEN 2
    WHEN (a.role = 'doctor'::text) THEN 3
    WHEN (a.role = 'viewer'::text) THEN 4
    ELSE 5
  END, u.created_at DESC;

-- ============ admin_list_view: admins only ============
create or replace view public.admin_list_view as
SELECT a.id, a.user_id, u.email, a.role,
       a.created_at AS admin_since, a.updated_at,
       COALESCE(sp.first_name, (u.raw_user_meta_data ->> 'first_name'::text), ''::text) AS first_name,
       COALESCE(sp.last_name, (u.raw_user_meta_data ->> 'last_name'::text), ''::text) AS last_name,
       u.last_sign_in_at
FROM admins a
  JOIN auth.users u ON a.user_id = u.id
  LEFT JOIN student_profiles sp ON u.id = sp.user_id
WHERE public.is_admin(auth.uid())
ORDER BY
  CASE a.role
    WHEN 'super_admin'::text THEN 1
    WHEN 'doctor'::text THEN 2
    WHEN 'admin'::text THEN 3
    ELSE 4
  END, a.created_at DESC;

-- ============ student_notes_summary: own rows or admin ============
create or replace view public.student_notes_summary as
SELECT student_id, course_id, course_name, chapter_id, chapter_name,
       count(*) AS total_notes,
       count(*) FILTER (WHERE is_pinned) AS pinned_notes,
       count(*) FILTER (WHERE is_important) AS important_notes,
       max(created_at) AS last_note_date,
       min(timestamp_seconds) AS first_timestamp,
       max(timestamp_seconds) AS last_timestamp
FROM video_notes vn
WHERE vn.student_id = auth.uid()
   OR public.is_admin(auth.uid())
GROUP BY student_id, course_id, course_name, chapter_id, chapter_name;

-- ============ student_recommendations_enriched: own student rows, own teacher rows, or admin ============
create or replace view public.student_recommendations_enriched as
SELECT sr.id, sr.student_id, sr.video_id, sr.reason, sr.match_score,
       sr.is_viewed, sr.is_helpful, sr.created_at, sr.viewed_at, sr.teacher_id,
       cv.title AS video_title,
       COALESCE(cv.thumbnail_url, ''::text) AS thumbnail_url,
       cv.video_url, cv.duration, cv.difficulty_level, cv.course_id,
       c.title AS course_name,
       u.raw_user_meta_data ->> 'full_name'::text AS student_name
FROM student_recommendations sr
  LEFT JOIN course_videos cv ON sr.video_id = cv.id
  LEFT JOIN courses c ON cv.course_id = c.id
  LEFT JOIN auth.users u ON sr.student_id = u.id
WHERE sr.student_id = auth.uid()
   OR sr.teacher_id = auth.uid()
   OR public.is_admin(auth.uid());

-- ============ teacher_alerts_summary: own teacher rows or admin ============
create or replace view public.teacher_alerts_summary as
SELECT teacher_id,
       count(*) FILTER (WHERE is_read = false) AS unread_count,
       count(*) FILTER (WHERE severity = 'critical' AND is_read = false) AS critical_unread,
       count(*) FILTER (WHERE severity = 'warning' AND is_read = false) AS warning_unread,
       count(*) AS total_alerts,
       max(created_at) AS last_alert_at
FROM teacher_alerts
WHERE teacher_id = auth.uid()
   OR public.is_admin(auth.uid())
GROUP BY teacher_id;
