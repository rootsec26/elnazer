-- Fix schema drift on public.desktop_auth_codes.
-- The live table predates migration 102 (archived): it is missing the
-- consumed_at column that consume_desktop_auth_code() updates, so every
-- desktop sign-in exchange failed with "column consumed_at does not exist".

alter table public.desktop_auth_codes
  add column if not exists consumed_at timestamptz;

create index if not exists desktop_auth_codes_consumed_at_idx
  on public.desktop_auth_codes (consumed_at);
