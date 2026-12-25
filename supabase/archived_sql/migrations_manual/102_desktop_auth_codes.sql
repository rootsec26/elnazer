-- Desktop auth one-time codes for the Windows (Electron) app.
-- The web callback stores a Supabase session under a random code bound to
-- the app's PKCE challenge; the app redeems it exactly once within 60s.

create table if not exists public.desktop_auth_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  code_challenge text not null,
  session_data jsonb not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists desktop_auth_codes_expires_at_idx
  on public.desktop_auth_codes (expires_at);

alter table public.desktop_auth_codes enable row level security;

-- No client policies: only the service role may read/write via the API.
revoke all on public.desktop_auth_codes from anon, authenticated;

grant all on public.desktop_auth_codes to service_role;

create or replace function public.consume_desktop_auth_code(
  p_code text,
  p_code_challenge text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.desktop_auth_codes%rowtype;
begin
  update public.desktop_auth_codes
     set consumed_at = now()
   where code = p_code
     and code_challenge = p_code_challenge
     and consumed_at is null
     and expires_at > now()
  returning * into v_row;

  if not found then
    return null;
  end if;

  return v_row.session_data;
end;
$$;

revoke all on function public.consume_desktop_auth_code(text, text) from public, anon, authenticated;
grant execute on function public.consume_desktop_auth_code(text, text) to service_role;
