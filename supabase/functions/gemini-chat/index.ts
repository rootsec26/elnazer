// @ts-nocheck: Deno runtime types
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { GoogleGenerativeAI } from "https://esm.sh/@google/generative-ai@0.24.1"
import { getCorsHeaders, handleCors } from '../_shared/cors.ts'

// Initialize Supabase client
const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const supabase = createClient(supabaseUrl, supabaseServiceKey)

// Gemini API Keys (secure server-side)
const GENERAL_API_KEYS = [
  Deno.env.get('GENERAL_API_KEY_1'),
  Deno.env.get('GENERAL_API_KEY_2'),
  Deno.env.get('GENERAL_API_KEY_3'),
].filter(Boolean) // Filter out empty keys

// Personal API key (optional)
const PERSONAL_API_KEY = Deno.env.get('GEMINI_API_KEY')

// Track exhausted keys in database
// Quota exhaustion is temporary — only honor marks newer than 15 minutes,
// and always fall back to the least-recently-exhausted key rather than fail.
const EXHAUSTED_KEY_TTL_MS = 15 * 60 * 1000

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('')
}

function isQuotaError(error: any): boolean {
  // Prefer structured status: HTTP 429 or Google status RESOURCE_EXHAUSTED
  const status = error?.status ?? error?.code ?? error?.error?.status ?? error?.error?.code
  if (status === 429 || String(status).toUpperCase() === 'RESOURCE_EXHAUSTED') return true
  const msg = String(error?.message || error || '')
  return /429|quota|resource.?exhausted|rate.?limit/i.test(msg)
}

interface ExhaustedKey {
  api_key: string
  exhausted_at: string
  user_id?: string
}

async function getExhaustedKeyRows(userId?: string): Promise<ExhaustedKey[]> {
  const since = new Date(Date.now() - EXHAUSTED_KEY_TTL_MS).toISOString()
  const { data, error } = await supabase
    .from('exhausted_api_keys')
    .select('api_key, exhausted_at')
    .eq(userId ? 'user_id' : 'user_id', userId || null)
    .gte('exhausted_at', since)

  if (error) {
    console.error('Error fetching exhausted keys:', error)
    return []
  }

  return data || []
}

// Rate limiting — DB-backed, keyed by user id. Fails CLOSED: this
// endpoint spends real API quota, so an unavailable limiter must not
// become an unlimited spend path.
async function checkRateLimit(userId: string, maxRequests: number, windowSeconds: number): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc('check_rate_limit_database', {
      p_user_id: userId,
      p_ip_address: null,
      p_endpoint: 'gemini-chat',
      p_max_requests: maxRequests,
      p_window_seconds: windowSeconds,
    })

    if (error) {
      console.error('Rate limit check error:', error)
      return false
    }

    return data?.allowed !== false
  } catch (error) {
    console.error('Rate limit function error:', error)
    return false
  }
}

// Get user admin status for rate limiting
async function isUserAdmin(userId: string): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from('admins')
      .select('user_id')
      .eq('user_id', userId)
      .limit(1)

    return !error && data && data.length > 0
  } catch (error) {
    console.error('Admin check error:', error)
    return false
  }
}

async function markKeyAsExhausted(apiKey: string, userId?: string): Promise<void> {
  const { error } = await supabase
    .from('exhausted_api_keys')
    .insert({
      // Store SHA-256 hash only — never the raw key
      api_key: await sha256Hex(apiKey),
      user_id: userId,
      exhausted_at: new Date().toISOString()
    })

  if (error) {
    console.error('Error marking key as exhausted:', error)
  }
}

async function getAvailableGeneralKey(userId?: string): Promise<string | null> {
  const rows = await getExhaustedKeyRows(userId)
  const exhaustedAt = new Map(rows.map(r => [r.api_key, r.exhausted_at]))
  const keys = GENERAL_API_KEYS.filter(Boolean) as string[]
  const hashed = await Promise.all(keys.map(async key => ({ key, hash: await sha256Hex(key) })))

  let pool = hashed.filter(h => !exhaustedAt.has(h.hash))
  if (pool.length === 0 && hashed.length > 0) {
    // Every key is inside the TTL window — use the oldest mark rather than fail
    pool = [...hashed].sort((a, b) =>
      String(exhaustedAt.get(a.hash) || '').localeCompare(String(exhaustedAt.get(b.hash) || ''))
    )
  }
  return pool[0]?.key ?? null
}

const GEMINI_TIMEOUT_MS = 25_000

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('gemini_timeout')), ms)),
  ])
}

async function callGeminiAPI(apiKey: string, prompt: string): Promise<string> {
  const genAI = new GoogleGenerativeAI(apiKey)
  const model = genAI.getGenerativeModel({
    model: 'gemini-3-flash-preview',
    generationConfig: {
      temperature: 0.7,
      topK: 40,
      topP: 0.95,
      maxOutputTokens: 2048,
      thinkingConfig: {
        thinkingLevel: "high"
      },
    },
  })

  const result = await withTimeout(model.generateContent(prompt), GEMINI_TIMEOUT_MS)
  const response = await result.response
  return response.text()
}

async function generateAIResponse(query: string, relevantChunks: any[], userId?: string): Promise<string> {
  // Try personal key first
  if (PERSONAL_API_KEY) {
    try {
      console.log('🔄 Trying personal API key...')

      const context = relevantChunks
        .map(chunk => `[${chunk.timestamp || 'Unknown time'}] ${chunk.author || 'Unknown'}: ${chunk.content}`)
        .join('\n\n')

      const prompt = `أنت مساعد ذكي متخصص في المحتوى التعليمي الجامعي. مهمتك هي الإجابة على أسئلة الطلاب بناءً على محادثات مجموعة واتساب جامعية باللغة العربية.

السياق من محادثات المجموعة:
${context}

سؤال المستخدم: ${query}

تعليمات هامة جداً (يجب الالتزام بها تماماً):
1. أجب فقط بناءً على المعلومات المتاحة في السياق أعلاه
2. إذا لم يكن السؤال مرتبط بالمحادثات أو لا توجد معلومات كافية، قل: "عذراً، لا أجد معلومات كافية في المحادثات المتاحة لهذا السؤال"
3. لا تخترع معلومات أو تفترض أي شيء ليس موجود في السياق
4. ركز على المعلومات الأكاديمية والجامعية فقط (امتحانات، مواد، درجات، مواعيد، إلخ)
5. كن دقيقاً ومباشراً في الإجابات - خاصة للمواعيد والتفاصيل
6. أشر إلى المصدر عند الإمكان (مثل: "حسب ما ذكره [الاسم]")
7. تجاهل أي محتوى غير تعليمي أو هزلي في السياق
8. استخدم لغة عربية فصحى واضحة ومهنية

هل يمكنني الإجابة على هذا السؤال بناءً على المحادثات أعلاه؟`

      return await callGeminiAPI(PERSONAL_API_KEY, prompt)
    } catch (error: any) {
      console.log('⏰ Personal API key exhausted, trying general keys...')

      // Mark personal key as exhausted for this user (quota errors only)
      if (isQuotaError(error)) {
        await markKeyAsExhausted(PERSONAL_API_KEY, userId)
      }

      // Try general keys
      const generalKey = await getAvailableGeneralKey(userId)
      if (generalKey) {
        try {
          console.log('🔄 Using general API key...')
          const prompt = `أنت مساعد ذكي متخصص في المحتوى التعليمي الجامعي. مهمتك هي الإجابة على أسئلة الطلاب بناءً على محادثات مجموعة واتساب جامعية.

السياق من محادثات المجموعة:
${relevantChunks.map(chunk => `[${chunk.timestamp || 'Unknown time'}] ${chunk.author || 'Unknown'}: ${chunk.content}`).join('\n\n')}

سؤال المستخدم: ${query}

هذه إجابة من نظام احتياطي. تعليمات هامة:
1. أجب فقط بناءً على المعلومات المتاحة في السياق
2. إذا لم يكن السؤال مرتبط بالمحادثات، قل أنك لا تجد معلومات كافية
3. ركز على المعلومات الأكاديمية والجامعية فقط
4. كن دقيقاً في المواعيد والتفاصيل`

          const response = await callGeminiAPI(generalKey, prompt)
          return `🤖 تم استخدام مفتاح API عام احتياطي (لأن الحد الشخصي انتهى)\n\n${response}`
        } catch (generalError: any) {
          console.log('❌ General API key also failed')

          // Mark general key as exhausted (quota errors only)
          if (isQuotaError(generalError)) {
            await markKeyAsExhausted(generalKey, userId)
          }

          // Try next general key
          const nextKey = await getAvailableGeneralKey(userId)
          if (nextKey) {
            try {
              const prompt = `أنت مساعد ذكي متخصص في المحتوى التعليمي الجامعي.

السياق من محادثات المجموعة:
${relevantChunks.map(chunk => `[${chunk.timestamp || 'Unknown time'}] ${chunk.author || 'Unknown'}: ${chunk.content}`).join('\n\n')}

سؤال المستخدم: ${query}

هذه محاولة ثانية من النظام الاحتياطي. تعليمات:
1. أجب فقط بناءً على السياق المتاح
2. إذا لم توجد معلومات، قل ذلك بوضوح
3. ركز على المحتوى التعليمي فقط`

              const response = await callGeminiAPI(nextKey, prompt)
              return `🤖 تم استخدام مفتاح API عام احتياطي (لأن الحد الشخصي انتهى)\n\n${response}`
            } catch (finalError: any) {
              console.log('🚫 All general API keys exhausted')
              if (isQuotaError(finalError)) {
                await markKeyAsExhausted(nextKey, userId)
              }
            }
          }
        }
      }
    }
  }

  // If no personal key, try general keys directly
  const generalKey = await getAvailableGeneralKey(userId)
  if (generalKey) {
    try {
      console.log('🔄 Using general API key (no personal key available)...')

      const context = relevantChunks
        .map(chunk => `[${chunk.timestamp || 'Unknown time'}] ${chunk.author || 'Unknown'}: ${chunk.content}`)
        .join('\n\n')

      const prompt = `أنت مساعد ذكي متخصص في المحتوى التعليمي الجامعي.

السياق من محادثات المجموعة:
${context}

سؤال المستخدم: ${query}

تعليمات:
1. أجب فقط بناءً على المعلومات المتاحة في السياق
2. إذا لم توجد معلومات كافية، قل ذلك
3. ركز على المحتوى الأكاديمي والجامعي فقط
4. كن دقيقاً في المواعيد والتفاصيل`

      return await callGeminiAPI(generalKey, prompt)
    } catch (error: any) {
      console.log('❌ General API key failed')
      if (isQuotaError(error)) {
        await markKeyAsExhausted(generalKey, userId)
      }
    }
  }

  // Fallback to showing relevant chunks
  console.log('📋 Using fallback - showing relevant chunks')
  const context = relevantChunks
    .slice(0, 3)
    .map(chunk => `${chunk.author || 'مستخدم'}: ${chunk.content}`)
    .join('\n\n')

  return `عذراً، لا أستطيع الإجابة على سؤالك حالياً بسبب مشاكل تقنية في خدمة الذكاء الاصطناعي. إليك المعلومات ذات الصلة من المحادثات:\n\n${context}\n\n💡 جرب إعادة تحميل الصفحة أو المحاولة مرة أخرى لاحقاً.`
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);

  try {
    // Handle CORS preflight
    const corsResponse = handleCors(req);
    if (corsResponse) {
      return corsResponse;
    }

    if (req.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Authentication is REQUIRED — the caller's identity comes from the
    // verified JWT only. userId/courseId in the body are ignored for
    // authorization (they may still be used for display purposes).
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Missing authorization' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }
    const { data: { user }, error: authError } = await supabase.auth.getUser(authHeader.substring(7))
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const isAdmin = await isUserAdmin(user.id)
    // Admins: 20 req/6h, Users: 5 req/6h (21600 seconds)
    const rateLimitAllowed = await checkRateLimit(user.id, isAdmin ? 20 : 5, 21600)
    if (!rateLimitAllowed) {
      return new Response(JSON.stringify({
        error: 'Rate limit exceeded',
        message: `لقد تجاوزت الحد المسموح. الحد: ${isAdmin ? 20 : 5} طلبات كل 6 ساعات.`,
        retryAfter: 21600,
      }), {
        status: 429,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
          'Retry-After': '21600'
        }
      })
    }

    const body = await req.json().catch(() => null)
    const { query, relevantChunks, courseId } = body || {}
    const userId = user.id // authoritative — never trust body.userId

    // Input size caps — the prompt is built from these, so unbounded
    // client input means unbounded token spend.
    const MAX_QUERY_CHARS = 2000
    const MAX_CHUNKS = 50
    const MAX_CHUNK_CHARS = 2000
    const MAX_TOTAL_CHUNK_CHARS = 30000
    if (typeof query !== 'string' || !query.trim() || query.length > MAX_QUERY_CHARS) {
      return new Response(JSON.stringify({ error: `query is required (max ${MAX_QUERY_CHARS} chars)` }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }
    if (!Array.isArray(relevantChunks) || relevantChunks.length === 0 || relevantChunks.length > MAX_CHUNKS) {
      return new Response(JSON.stringify({ error: `relevantChunks must be a non-empty array (max ${MAX_CHUNKS})` }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }
    let totalChunkChars = 0
    const safeChunks = relevantChunks.map((c: any) => {
      const content = typeof c?.content === 'string' ? c.content.slice(0, MAX_CHUNK_CHARS) : ''
      totalChunkChars += content.length
      return {
        timestamp: typeof c?.timestamp === 'string' ? c.timestamp.slice(0, 100) : undefined,
        author: typeof c?.author === 'string' ? c.author.slice(0, 100) : undefined,
        content,
      }
    }).filter((c: any) => c.content.length > 0)
    if (safeChunks.length === 0 || totalChunkChars > MAX_TOTAL_CHUNK_CHARS) {
      return new Response(JSON.stringify({ error: `relevantChunks too large (max ~${MAX_TOTAL_CHUNK_CHARS} chars total)` }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Check course enrollment if courseId is provided — against the
    // AUTHENTICATED user, never a client-supplied id.
    if (courseId) {
      try {
        const { data: enrollment, error: enrollmentError } = await supabase
          .from('enrollments')
          .select('status')
          .eq('student_id', userId)
          .eq('course_id', courseId)
          .eq('status', 'active')
          .limit(1)
          .single()

        if (enrollmentError || !enrollment) {
          return new Response(JSON.stringify({
            error: 'Access denied',
            message: 'يجب أن تكون مشتركاً في هذا الكورس لاستخدام المساعد الذكي. يرجى الاشتراك أولاً.',
            requiresEnrollment: true
          }), {
            status: 403,
            headers: {
              ...corsHeaders,
              'Content-Type': 'application/json'
            }
          })
        }
      } catch (error) {
        console.error('Enrollment check error:', error)
        return new Response(JSON.stringify({
          error: 'Access denied',
          message: 'حدث خطأ في التحقق من الاشتراك. يرجى المحاولة مرة أخرى.',
          requiresEnrollment: true
        }), {
          status: 403,
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json'
          }
        })
      }
    }

    const response = await generateAIResponse(query, safeChunks, userId)

    // Content Security Policy for API responses (not directly applicable but good practice)
    const cspHeader = [
      "default-src 'self'",
      "script-src 'none'",
      "style-src 'none'",
      "img-src 'none'",
      "connect-src 'none'",
      "font-src 'none'",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'none'",
      "frame-ancestors 'none'"
    ].join('; ');

    return new Response(JSON.stringify({ response }), {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'X-XSS-Protection': '1; mode=block',
        'Referrer-Policy': 'strict-origin-when-cross-origin'
      }
    })

  } catch (error) {
    console.error('Edge Function Error:', error.message)

    return new Response(JSON.stringify({
      error: 'Internal server error'
    }), {
      status: 500,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json'
      }
    })
  }
})
