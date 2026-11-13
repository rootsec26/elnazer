// @ts-nocheck: Deno runtime types
// AuraAI admin edge function — AI lesson-spec draft generation (Phase 3b).
// Actions: { action: "generate_spec", topic, level, notes }
// verify_jwt ON + re-verifies admin role server-side. Never approves lessons.
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { GoogleGenerativeAI } from "https://esm.sh/@google/generative-ai@0.24.1"
import { getCorsHeaders, handleCors } from '../_shared/cors.ts'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const supabase = createClient(supabaseUrl, supabaseServiceKey)

const GENERAL_API_KEYS = [
  Deno.env.get('GENERAL_API_KEY_1'),
  Deno.env.get('GENERAL_API_KEY_2'),
  Deno.env.get('GENERAL_API_KEY_3'),
].filter(Boolean)
const PERSONAL_API_KEY = Deno.env.get('GEMINI_API_KEY')
const MODEL_NAME = 'gemini-3-flash-preview'
const GEMINI_TIMEOUT_MS = 25000
const GENERATE_DAILY_CAP = 10
const MAX_TOPIC_CHARS = 200
const MAX_NOTES_CHARS = 2000
const ALLOWED_LEVELS = new Set(['thanaweya_amma', 'prep', 'general'])

function json(body: any, status = 200, corsHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('gemini_timeout')), ms)),
  ])
}

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('')
}

const EXHAUSTED_KEY_TTL_MS = 15 * 60 * 1000

// api_key column stores SHA-256 hashes, never raw keys.
async function getExhaustedKeyRows(): Promise<Map<string, string>> {
  const since = new Date(Date.now() - EXHAUSTED_KEY_TTL_MS).toISOString()
  const { data, error } = await supabase
    .from('exhausted_api_keys').select('api_key, exhausted_at').gte('exhausted_at', since)
  if (error) return new Map()
  return new Map((data || []).map((r: any) => [r.api_key, r.exhausted_at]))
}

async function markKeyAsExhausted(apiKey: string, userId?: string) {
  await supabase.from('exhausted_api_keys').insert({
    api_key: await sha256Hex(apiKey), user_id: userId || null, exhausted_at: new Date().toISOString(),
  })
}

function isQuotaError(err: any): boolean {
  const status = err?.status ?? err?.code ?? err?.error?.status ?? err?.error?.code
  if (status === 429 || String(status).toUpperCase() === 'RESOURCE_EXHAUSTED') return true
  const msg = String(err?.message || err || '')
  return /429|quota|resource.?exhausted|rate.?limit/i.test(msg)
}

async function callGemini(key: string, prompt: string) {
  const genAI = new GoogleGenerativeAI(key)
  const model = genAI.getGenerativeModel({
    model: MODEL_NAME,
    generationConfig: { temperature: 0.4, maxOutputTokens: 4096, responseMimeType: 'application/json' },
  })
  return await withTimeout((async () => {
    const result = await model.generateContent(prompt)
    return (await result.response).text()
  })(), GEMINI_TIMEOUT_MS)
}

async function rotateKeys(fn: (key: string) => Promise<string>, userId: string): Promise<string> {
  const candidates = [PERSONAL_API_KEY, ...GENERAL_API_KEYS].filter(Boolean) as string[]
  if (candidates.length === 0) {
    console.error('aura-admin: no Gemini API key configured')
    throw new Error('no_gemini_keys_configured')
  }
  const exhaustedAt = await getExhaustedKeyRows()
  const hashed = await Promise.all(candidates.map(async (key) => ({ key, hash: await sha256Hex(key) })))
  let pool = hashed.filter(h => !exhaustedAt.has(h.hash))
  if (pool.length === 0 && hashed.length > 0) {
    pool = [...hashed].sort((a, b) =>
      String(exhaustedAt.get(a.hash) || '').localeCompare(String(exhaustedAt.get(b.hash) || '')))
  }
  let lastErr: any = null
  for (const { key } of pool) {
    try {
      await supabase.from('aura_ai_calls').insert({ user_id: userId, kind: 'generate' })
      return await fn(key)
    } catch (err: any) {
      lastErr = err
      if (isQuotaError(err)) await markKeyAsExhausted(key, userId)
      continue
    }
  }
  throw lastErr || new Error('No Gemini API key available')
}

async function getSettings() {
  try {
    const { data } = await supabase.from('aura_settings').select('*').eq('id', true).maybeSingle()
    return {
      enabled: data ? data.enabled !== false : true,
      cap: data?.global_daily_ai_calls_cap || 1500,
    }
  } catch { return { enabled: true, cap: 1500 } }
}

// ---------- strict spec validation ----------
function isStr(v: any): v is string { return typeof v === 'string' && v.trim().length > 0 }

function validateSpecJson(raw: string): any | null {
  let p: any
  try { p = JSON.parse(raw) } catch { return null }
  if (!p || typeof p !== 'object') return null
  if (!Array.isArray(p.key_concepts) || p.key_concepts.length < 3 || !p.key_concepts.every(isStr)) return null
  if (!Array.isArray(p.rules) || p.rules.length < 3 || !p.rules.every(isStr)) return null
  if (!Array.isArray(p.common_misconceptions) || p.common_misconceptions.length < 3) return null
  for (const m of p.common_misconceptions) {
    if (!m || typeof m !== 'object' || !isStr(m.wrong_belief) || !isStr(m.why_wrong) || !isStr(m.counter_example)) return null
  }
  if (!Array.isArray(p.exceptions) || p.exceptions.length < 2 || !p.exceptions.every(isStr)) return null
  if (!Array.isArray(p.good_examples) || p.good_examples.length < 4 || !p.good_examples.every(isStr)) return null
  if (!Array.isArray(p.challenge_bank) || p.challenge_bank.length < 4) return null
  for (const c of p.challenge_bank) {
    if (!c || typeof c !== 'object' || !isStr(c.question) || !isStr(c.expected_reasoning)) return null
  }
  return {
    key_concepts: p.key_concepts.map((s: string) => s.trim()),
    rules: p.rules.map((s: string) => s.trim()),
    common_misconceptions: p.common_misconceptions.map((m: any) => ({
      wrong_belief: m.wrong_belief.trim(), why_wrong: m.why_wrong.trim(), counter_example: m.counter_example.trim(),
    })),
    exceptions: p.exceptions.map((s: string) => s.trim()),
    good_examples: p.good_examples.map((s: string) => s.trim()),
    challenge_bank: p.challenge_bank.map((c: any) => ({
      question: c.question.trim(), expected_reasoning: c.expected_reasoning.trim(),
    })),
  }
}

function buildGeneratePrompt(topic: string, level: string, notes: string): string {
  return `You are writing the TEACHER SPEC for an English grammar lesson in an Egyptian Thanaweya Amma exam-prep app. The spec is the ONLY source of truth a Socratic AI tutor may use — it must be precise, exam-relevant, and complete.

TOPIC: ${topic}
LEVEL: ${level}
TEACHER NOTES: ${notes || '(none)'}

Produce a JSON object with EXACTLY these fields:
{
  "key_concepts": ["..."],          // 4-6 short concept statements the student must master
  "rules": ["..."],                // 4-7 precise grammar rules, each one sentence
  "common_misconceptions": [{"wrong_belief": "...", "why_wrong": "...", "counter_example": "..."}],  // 4-6 items — real mistakes Egyptian students make
  "exceptions": ["..."],            // 2-4 exceptions/edge cases
  "good_examples": ["..."],         // 5-7 correct example sentences a student could say
  "challenge_bank": [{"question": "...", "expected_reasoning": "..."}]  // 5-7 probing questions with the reasoning a strong answer contains
}

Rules for the content:
- Align with the Egyptian Thanaweya Amma English curriculum and common exam traps.
- Every rule must be verifiable and unambiguous. No vague advice.
- counter_example must be a concrete wrong-vs-right pair or a clear wrong sentence + fix.
- expected_reasoning describes the reasoning, NOT a script the student must recite.
- Output ONLY the JSON object. No markdown, no commentary.`
}

async function handleGenerateSpec(userId: string, body: any, corsHeaders: Record<string, string>) {
  const { topic, level, notes } = body || {}
  if (!isStr(topic) || topic.length > MAX_TOPIC_CHARS) {
    return json({ error: 'topic is required (max 200 chars)' }, 400, corsHeaders)
  }
  const lv = isStr(level) ? level.trim() : 'thanaweya_amma'
  if (!ALLOWED_LEVELS.has(lv)) return json({ error: 'invalid level' }, 400, corsHeaders)
  const nt = isStr(notes) ? notes.slice(0, MAX_NOTES_CHARS) : ''

  // Re-verify admin server-side (JWT already verified by gateway)
  const { data: admin } = await supabase.from('admins')
    .select('user_id').eq('user_id', userId)
    .in('role', ['super_admin', 'admin']).eq('is_active', true).limit(1)
  if (!admin || admin.length === 0) return json({ error: 'Forbidden' }, 403, corsHeaders)

  // Kill switch + global cap
  const settings = await getSettings()
  if (!settings.enabled) {
    return json({ error: 'AuraAI is temporarily unavailable. Please try again later.' }, 503, corsHeaders)
  }
  const { count: globalCalls } = await supabase.from('aura_ai_calls')
    .select('id', { count: 'exact', head: true })
    .gte('created_at', new Date(Date.now() - 24 * 3600 * 1000).toISOString())
  if ((globalCalls || 0) >= settings.cap) {
    return json({ error: 'AuraAI is very busy right now. Please try again later.' }, 429, corsHeaders)
  }

  // 10 generations/day/admin
  const { count: myGens } = await supabase.from('aura_ai_calls')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId).eq('kind', 'generate')
    .gte('created_at', new Date(Date.now() - 24 * 3600 * 1000).toISOString())
  if ((myGens || 0) >= GENERATE_DAILY_CAP) {
    return json({ error: 'Daily generation limit reached (10/day)' }, 429, corsHeaders)
  }

  const prompt = buildGeneratePrompt(topic.trim(), lv, nt)
  let spec: any = null
  for (let attempt = 0; attempt < 2 && !spec; attempt++) {
    try {
      const raw = await rotateKeys((key) => callGemini(key, prompt), userId)
      spec = validateSpecJson(raw)
    } catch (err: any) {
      console.error('aura-admin generate failed:', err?.message || 'unknown')
      return json({ error: 'AuraAI is temporarily unavailable. Please try again.' }, 502, corsHeaders)
    }
  }
  if (!spec) {
    return json({ error: 'AI returned an invalid draft. Please try again.' }, 502, corsHeaders)
  }

  // Persist: draft lesson (never approved) + inactive draft badge
  const title = topic.trim().slice(0, 120)
  const { data: lesson, error: lErr } = await supabase.from('aura_lesson_specs')
    .insert({
      title, level: lv, is_approved: false, source: 'ai_generated',
      key_concepts: spec.key_concepts, rules: spec.rules,
      common_misconceptions: spec.common_misconceptions,
      exceptions: spec.exceptions, good_examples: spec.good_examples,
      challenge_bank: spec.challenge_bank,
    })
    .select('id')
    .single()
  if (lErr || !lesson) {
    console.error('aura-admin lesson insert failed:', lErr?.message)
    return json({ error: 'Could not save the draft lesson' }, 500, corsHeaders)
  }

  const badgeName = `${title} — AuraAI`.slice(0, 80)
  const { data: badge } = await supabase.from('badges')
    .insert({
      name: badgeName,
      description: `Earned by completing an AuraAI verdict session on "${title}".`,
      icon: '✨', color: 'gold', rarity: 'rare', category: 'special',
      criteria_type: 'aura_verdict', criteria_value: 1, points_reward: 500, is_active: false,
    })
    .select('id')
    .single()
  if (badge) {
    await supabase.from('aura_lesson_specs')
      .update({ badge_id: badge.id }).eq('id', lesson.id)
  }

  return json({ lesson_id: lesson.id, badge_id: badge?.id || null }, 200, corsHeaders)
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin')
  const corsHeaders = getCorsHeaders(origin)
  try {
    const corsResponse = handleCors(req)
    if (corsResponse) return corsResponse
    if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405, corsHeaders)

    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) return json({ error: 'Missing authorization' }, 401, corsHeaders)
    const { data: { user }, error: authErr } = await supabase.auth.getUser(authHeader.substring(7))
    if (authErr || !user) return json({ error: 'Invalid token' }, 401, corsHeaders)

    const body = await req.json().catch(() => null)
    if (!body?.action) return json({ error: 'Missing action' }, 400, corsHeaders)
    if (body.action === 'generate_spec') {
      return await handleGenerateSpec(user.id, body, corsHeaders)
    }
    return json({ error: 'Unknown action' }, 400, corsHeaders)
  } catch (error: any) {
    console.error('aura-admin edge function error:', error?.message || error)
    return json({ error: 'Internal server error' }, 500, corsHeaders)
  }
})
