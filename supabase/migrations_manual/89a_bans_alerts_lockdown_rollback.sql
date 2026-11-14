-- Rollback for 89a: student_bans + teacher_alerts policy/grant restoration.
-- Snapshot taken before change. Original policies:
--
-- student_bans:
--   "Student bans: Admin read"        SELECT {public}  qual: EXISTS(admins a where a.user_id=auth.uid())
--   "Student bans: Admin update"      UPDATE {public}  qual: EXISTS(admins a where a.user_id=auth.uid())
--   "Student bans: System insert"     INSERT {public}  with_check: true            <-- DROPPED
--   "ban_admins_manage_student_bans"  ALL    {authenticated} qual/check: is_admin(auth.uid())
--   "ban_students_read_own"           SELECT {authenticated} qual: student_id = auth.uid()
--
-- teacher_alerts:
--   "System can insert alerts"              INSERT {public}  with_check: true   <-- DROPPED
--   "Teachers can delete their own alerts"   DELETE {public}  qual: teacher_id = auth.uid()
--   "Teachers can update their own alerts"   UPDATE {public}  qual/check: teacher_id = auth.uid()
--   "Teachers can view their own alerts"     SELECT {public}  qual: teacher_id = auth.uid()
--
-- Original grants: anon+authenticated held arwdDxtm on both tables (full DML).

grant insert, update, delete on public.student_bans to anon;
grant insert on public.student_bans to authenticated;

create policy "Student bans: System insert" on public.student_bans
  for insert to public with check (true);

grant insert, update, delete on public.teacher_alerts to anon;
grant insert on public.teacher_alerts to authenticated;

create policy "System can insert alerts" on public.teacher_alerts
  for insert to public with check (true);
