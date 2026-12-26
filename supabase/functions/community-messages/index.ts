// @ts-nocheck: Deno runtime types
// community-messages — encryption gateway for the group chat.
//
// Message text is sealed with AES-256-GCM here before it is written and
// opened here before it is returned, so community_messages only ever holds
// ciphertext (migration 126). Every RPC runs with the caller's own JWT, so
// the membership / join / mute / ban / admin checks in SQL stay in force.
//
// Actions (POST JSON, authenticated):
//   { action: "state", p_slug }
//   { action: "list", p_group_id, p_limit?, p_before? }
//   { action: "get",  p_ids: string[] }                 — realtime fetch
//   { action: "send", p_group_id, p_content, p_message_type?, ... }
//   { action: "edit", p_message_id, p_content }             — sender-only
//   { action: "admin-list", p_group_id?, p_limit? }
//   { action: "admin-reports", p_status?, p_limit? }
//
// Secret: CHAT_ENCRYPTION_KEY (64 hex chars = 32 bytes). With no key the
// function fails closed — nothing is ever stored or returned unencrypted.
// Logs never contain message text, tokens or key material.
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { getCorsHeaders, handleCors } from '../_shared/cors.ts'
import { createChatCipher, parseChatEncryptionKey, type ChatCipher } from '../_shared/chatCrypto.ts'
import {
  handleCommunityAction,
  type CommunityHandlerContext,
  type CommunityHandlerResult,
  type CommunityRpc,
} from '../_shared/communitySecure.ts'

const supabaseUrl = Deno.env.get('SUPABASE_URL')
const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
const MAX_BODY_BYTES = 64 * 1024
const NO_SESSION = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }

// Imported once per isolate. A missing/invalid key is reported per request
// instead of crashing at boot, and never replaced by a fallback key.
let cipherPromise: Promise<ChatCipher> | null = null
function getCipher(): Promise<ChatCipher> {
  if (!cipherPromise) {
    cipherPromise = (async () =>
      createChatCipher(parseChatEncryptionKey(Deno.env.get('CHAT_ENCRYPTION_KEY'))))()
  }
  return cipherPromise
}

function json(body: unknown, status = 200, corsHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  const corsResponse = handleCors(req)
  if (corsResponse) return corsResponse
  const corsHeaders = getCorsHeaders(req.headers.get('origin'))

  if (req.method !== 'POST') return json({ success: false, error: 'invalid_request' }, 405, corsHeaders)
  if (!supabaseUrl || !supabaseAnonKey) {
    console.error('community-messages: SUPABASE_URL / SUPABASE_ANON_KEY missing')
    return json({ success: false, error: 'server_misconfigured' }, 500, corsHeaders)
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) return json({ success: false, error: 'unauthorized' }, 401, corsHeaders)
  const token = authHeader.slice(7)

  // Signed-in users only: an anon key alone carries no user and is rejected here.
  const anonClient = createClient(supabaseUrl, supabaseAnonKey, { auth: NO_SESSION })
  const { data: { user }, error: authError } = await anonClient.auth.getUser(token)
  if (authError || !user) return json({ success: false, error: 'unauthorized' }, 401, corsHeaders)

  let action: unknown
  let body: Record<string, unknown>
  try {
    const raw = await req.text()
    if (raw.length > MAX_BODY_BYTES) return json({ success: false, error: 'invalid_request' }, 413, corsHeaders)
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('bad body')
    body = parsed
    action = parsed.action
  } catch {
    return json({ success: false, error: 'invalid_request' }, 400, corsHeaders)
  }
  if (typeof action !== 'string') return json({ success: false, error: 'invalid_request' }, 400, corsHeaders)

  let cipher: ChatCipher
  try {
    cipher = await getCipher()
  } catch (error) {
    console.error(`community-messages: CHAT_ENCRYPTION_KEY unusable (${error?.name ?? 'Error'})`)
    return json({ success: false, error: 'encryption_unavailable' }, 500, corsHeaders)
  }

  // Runs every RPC as the caller — this adds cryptography, never privileges.
  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: NO_SESSION,
  })
  const rpc: CommunityRpc = (fn, args) => userClient.rpc(fn, args)
  const ctx: CommunityHandlerContext = {
    rpc,
    cipher,
    warn: (message) => console.warn(`community-messages: ${message}`),
  }

  let result: CommunityHandlerResult
  try {
    result = await handleCommunityAction(ctx, action, body)
  } catch (error) {
    console.error(`community-messages: unexpected error (${error?.name ?? 'Error'})`)
    return json({ success: false, error: 'unknown' }, 500, corsHeaders)
  }
  return json(result, 200, corsHeaders)
})
