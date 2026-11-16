-- ROLLBACK for 107e_idor_progress_notes — GENERATED from _db_snapshot (live SELECT dump).
-- VERIFY against live before running: defs/policies may have drifted since snapshot.
-- Run inside a transaction; review output. Generated: 2026-11-16T05:34:10.995Z

ALTER FUNCTION public.add_video_note__internal RENAME TO add_video_note; -- restore original name
-- then DROP the wrapper public.add_video_note(...) created by the migration, and re-GRANT per original ACL
ALTER FUNCTION public.record_glossary_search__internal RENAME TO record_glossary_search; -- restore original name
-- then DROP the wrapper public.record_glossary_search(...) created by the migration, and re-GRANT per original ACL
ALTER FUNCTION public.save_quiz_progress__internal RENAME TO save_quiz_progress; -- restore original name
-- then DROP the wrapper public.save_quiz_progress(...) created by the migration, and re-GRANT per original ACL
ALTER FUNCTION public.toggle_note_important__internal RENAME TO toggle_note_important; -- restore original name
-- then DROP the wrapper public.toggle_note_important(...) created by the migration, and re-GRANT per original ACL
ALTER FUNCTION public.toggle_note_pin__internal RENAME TO toggle_note_pin; -- restore original name
-- then DROP the wrapper public.toggle_note_pin(...) created by the migration, and re-GRANT per original ACL
ALTER FUNCTION public.update_content_progress__internal RENAME TO update_content_progress; -- restore original name
-- then DROP the wrapper public.update_content_progress(...) created by the migration, and re-GRANT per original ACL
ALTER FUNCTION public.update_lecture_progress__internal RENAME TO update_lecture_progress; -- restore original name
-- then DROP the wrapper public.update_lecture_progress(...) created by the migration, and re-GRANT per original ACL

-- ROLLBACK END