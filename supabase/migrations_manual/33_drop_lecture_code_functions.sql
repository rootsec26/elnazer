-- Drop lecture codes RPC functions (no longer needed)
DROP FUNCTION IF EXISTS public.get_videos_with_lecture_codes();
DROP FUNCTION IF EXISTS public.get_lecture_codes_by_custom_id(text);
DROP FUNCTION IF EXISTS public.get_lecture_codes_admin(text);
DROP FUNCTION IF EXISTS public.generate_lecture_codes_by_custom_id(text, uuid);
DROP FUNCTION IF EXISTS public.generate_lecture_codes(text, uuid);
