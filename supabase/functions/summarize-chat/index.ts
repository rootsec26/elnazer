// @ts-nocheck: Deno runtime types
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { GoogleGenerativeAI } from "https://esm.sh/@google/generative-ai@0.24.1"
import { getCorsHeaders, handleCors } from '../_shared/cors.ts'
import { enforceRateLimit } from '../_shared/sanitization.ts'

interface ImportantMessage {
  id: string;
  content: string;
  sender_id: string;
  sender_name: string;
  created_at: string;
  context: string;
}

serve(async (req) => {
  const origin = req.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);

  // Handle CORS preflight
  const corsResponse = handleCors(req);
  if (corsResponse) {
    return corsResponse;
  }

  // Rate limit: 10 requests per minute per IP
  const rateLimitResponse = enforceRateLimit(req, 10, 60000);
  if (rateLimitResponse) {
    return rateLimitResponse;
  }

  try {
    // Initialize Supabase client
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    )

    // Get the user from the request
    const {
      data: { user },
    } = await supabaseClient.auth.getUser()

    if (!user) {
      throw new Error('User not authenticated')
    }

    // Per-user daily cap via DB-backed limiter (the in-memory IP limiter
    // above resets on every cold start and is not user-scoped).
    const { data: rl } = await supabaseClient.rpc('check_rate_limit_database', {
      p_user_id: user.id,
      p_ip_address: null,
      p_endpoint: 'summarize-chat',
      p_max_requests: 10,
      p_window_seconds: 86400,
    })
    if (rl && rl.allowed === false) {
      return new Response(
        JSON.stringify({ error: 'Rate limit exceeded', success: false }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 429 }
      )
    }

    const { chatId } = await req.json()

    if (!chatId) {
      throw new Error('Chat ID is required')
    }

    // Verify user has access to this chat
    const { data: chatParticipant, error: participantError } = await supabaseClient
      .from('chat_participants')
      .select('chat_id')
      .eq('chat_id', chatId)
      .eq('user_id', user.id)
      .single()

    if (participantError || !chatParticipant) {
      throw new Error('Access denied: User is not a participant in this chat')
    }

    // Get recent messages for summarization (last 50 messages)
    const { data: messages, error: messagesError } = await supabaseClient
      .from('messages')
      .select(`
        id,
        content,
        sender_id,
        created_at,
        sender:auth.users!messages_sender_id_fkey(id, email, raw_user_meta_data)
      `)
      .eq('chat_id', chatId)
      .order('created_at', { ascending: false })
      .limit(50)

    if (messagesError) {
      throw messagesError
    }

    if (!messages || messages.length === 0) {
      return new Response(
        JSON.stringify({ message: 'No messages to summarize' }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        }
      )
    }

    // Reverse messages to chronological order
    const chronologicalMessages = messages.reverse()

    // Initialize Gemini AI — gemini-pro is retired; use the current flash model
    const genAI = new GoogleGenerativeAI(Deno.env.get('GEMINI_API_KEY') ?? '')
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      generationConfig: { maxOutputTokens: 2048 },
    })

    // Cap the transcript size — 50 unbounded messages could be a huge prompt
    const MAX_CONVERSATION_CHARS = 30000
    const conversationText = chronologicalMessages
      .map(msg => {
        // Prefer display name; never send the user's email to the AI provider
        const senderName = msg.sender?.raw_user_meta_data?.display_name ||
          msg.sender?.raw_user_meta_data?.name ||
          'مستخدم'
        return `${senderName}: ${String(msg.content || '').slice(0, 1000)}`
      })
      .join('\n')
      .slice(0, MAX_CONVERSATION_CHARS)

    // AI Prompt for summarization and important message detection
    const prompt = `
    قم بتحليل المحادثة التالية وأعد:

    1. ملخصاً موجزاً للمحادثة باللغة العربية (لا يتجاوز 200 كلمة)
    2. تحديد الرسائل المهمة مع السياق الكامل لكل رسالة مهمة

    المحادثة:
    ${conversationText}

    يرجى تقديم النتيجة بتنسيق JSON بالشكل التالي:
    {
      "summary": "الملخص هنا",
      "important_messages": [
        {
          "id": "message_id",
          "content": "محتوى الرسالة",
          "sender_name": "اسم المرسل",
          "context": "السياق المحيط بالرسالة المهمة"
        }
      ]
    }

    معايير تحديد الرسائل المهمة:
    - الرسائل التي تحتوي على قرارات أو اتفاقيات
    - الرسائل التي تحتوي على معلومات مهمة أو حقائق
    - الرسائل التي تحتوي على طلبات أو وعود
    - الرسائل التي تحتوي على أسئلة مهمة أو إجابات حاسمة
    - الرسائل التي تظهر تغييراً في الرأي أو التوجه
    `

    // Generate AI response
    const result = await model.generateContent(prompt)
    const response = await result.response
    const aiResponseText = response.text()

    // Parse AI response
    let aiAnalysis
    try {
      // Extract JSON from the response (AI might add extra text)
      const jsonMatch = aiResponseText.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        aiAnalysis = JSON.parse(jsonMatch[0])
      } else {
        aiAnalysis = JSON.parse(aiResponseText)
      }
    } catch (parseError) {
      console.error('Error parsing AI response:', parseError)
      // Fallback analysis
      aiAnalysis = {
        summary: 'تم تحليل المحادثة بواسطة الذكاء الاصطناعي',
        important_messages: []
      }
    }

    // Prepare important messages with full context
    const importantMessages: ImportantMessage[] = aiAnalysis.important_messages?.map((msg: any) => {
      // Find the original message to get full details
      const originalMessage = chronologicalMessages.find(m => {
        const senderName = m.sender?.raw_user_meta_data?.display_name ||
          m.sender?.raw_user_meta_data?.name ||
          m.sender?.email?.split('@')[0] ||
          'مستخدم'
        return m.content === msg.content && senderName === msg.sender_name
      })

      if (originalMessage) {
        return {
          id: originalMessage.id,
          content: originalMessage.content,
          sender_id: originalMessage.sender_id,
          sender_name: msg.sender_name,
          created_at: originalMessage.created_at,
          context: msg.context || originalMessage.content
        }
      }

      return null
    }).filter(Boolean) || []

    // Get the last processed message ID
    const lastMessageId = chronologicalMessages[chronologicalMessages.length - 1]?.id

    // Save AI summary to database
    const { error: summaryError } = await supabaseClient
      .from('ai_summaries')
      .insert({
        chat_id: chatId,
        summary_content: aiAnalysis.summary,
        important_messages: importantMessages,
        last_message_id: lastMessageId,
      })

    if (summaryError) {
      throw summaryError
    }

    return new Response(
      JSON.stringify({
        success: true,
        summary: aiAnalysis.summary,
        important_messages_count: importantMessages.length,
        message: 'تم إنشاء ملخص الذكاء الاصطناعي بنجاح'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    )

  } catch (error) {
    console.error('Error in summarize-chat function:', error)
    return new Response(
      JSON.stringify({
        error: 'An error occurred while processing your request',
        success: false
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    )
  }
})
