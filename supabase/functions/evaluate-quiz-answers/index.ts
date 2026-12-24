import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { getCorsHeaders, handleCors } from '../_shared/cors.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? Deno.env.get('VITE_SUPABASE_URL');
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing env vars:', { supabaseUrl: !!supabaseUrl, supabaseServiceKey: !!supabaseServiceKey });
  throw new Error('Missing Supabase environment variables');
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

/**
 * Normalize any value to a comparable string for grading.
 * Handles: number, string number ("0", "1"), "True"/"False", "true"/"false",
 * index strings ("0", "1", "2", "3"), letter strings ("A", "B", "C", "D").
 * Returns a lowercase trimmed string.
 */
function normalizeAnswer(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value).trim();
  const lower = str.toLowerCase();
  // Map boolean-like strings to index strings
  if (lower === 'true' || lower === 't' || lower === 'a') return '0';
  if (lower === 'false' || lower === 'f' || lower === 'b') return '1';
  // If it's a pure number string, return as-is (normalized)
  const num = Number(lower);
  if (Number.isFinite(num)) return String(num);
  // Otherwise return the lowercase trimmed string
  return lower;
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);

  // Handle CORS preflight
  const corsResponse = handleCors(req);
  if (corsResponse) {
    return corsResponse;
  }

  try {
    // Authenticate the user
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Create authenticated Supabase client
    const supabaseAuth = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } },
    });

    // Verify the user's session
    const { data: { user }, error: authError } = await supabaseAuth.auth.getUser();
    
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const { quizId, userId, answers, startedAt, timeTakenSeconds, signature, sessionId, timestamp } = await req.json();

    // Verify user can only submit for themselves
    if (user.id !== userId) {
      return new Response(
        JSON.stringify({ error: 'You can only submit quizzes for yourself' }),
        {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Verify quiz submission signature (anti-replay)
    if (signature && sessionId && timestamp) {
      const { data: sigValid } = await supabaseAuth.rpc('verify_quiz_signature', {
        p_quiz_id: quizId,
        p_session_id: sessionId,
        p_timestamp: timestamp,
        p_signature: signature,
        p_max_age_seconds: 3600,
      });

      if (!sigValid) {
        return new Response(
          JSON.stringify({ error: 'Invalid or expired quiz submission' }),
          {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
    }

    // Check rate limit
    const { data: rateLimitResult } = await supabaseAuth.rpc('check_rate_limit_database', {
      p_user_id: user.id,
      p_endpoint: 'evaluate-quiz-answers',
      p_max_requests: 10,
      p_window_seconds: 60,
    });

    if (rateLimitResult && !rateLimitResult.allowed) {
      return new Response(
        JSON.stringify({ error: 'Rate limit exceeded', retry_after: rateLimitResult.retry_after_seconds }),
        {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Retry-After': String(rateLimitResult.retry_after_seconds) },
        }
      );
    }

    if (!quizId || !userId || !answers || !Array.isArray(answers)) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Fetch quiz basic info (include access-control columns)
    const { data: quiz, error: quizError } = await supabase
      .from('quizzes')
      .select('id, title, results_visibility_mode, is_published, status, course_id, unit_id, user_id, created_by, max_attempts, attempts_allowed, duration_seconds, duration_minutes')
      .eq('id', quizId)
      .single();

    if (quizError || !quiz) {
      return new Response(
        JSON.stringify({ error: 'Quiz not found' }),
        {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Only published/active quizzes can be submitted to.
    const published = quiz.is_published === true || quiz.status === 'published' || quiz.status === 'active';
    if (!published) {
      return new Response(
        JSON.stringify({ error: 'Quiz is not available' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Access control mirrors submit_quiz_attempt (the primary grading RPC).
    // has_course_access() resolves auth.uid() from the JWT — under the
    // service_role client that is NULL, so access is evaluated directly
    // for the verified user (enrollment / admin / instructor / free course).
    const isQuizOwner = quiz.user_id === user.id || quiz.created_by === user.id;
    const { data: isAdminRow } = await supabase
      .from('admins')
      .select('user_id')
      .eq('user_id', user.id)
      .limit(1)
      .maybeSingle();
    const isAdmin = !!isAdminRow;

    if (!isAdmin && !isQuizOwner) {
      // Course-bound quiz: the student must have access
      // (enrollment / course access code / free published course).
      if (quiz.course_id) {
        const { data: accessRow } = await supabase
          .from('enrollments')
          .select('id')
          .eq('student_id', user.id)
          .eq('course_id', quiz.course_id)
          .eq('status', 'active')
          .limit(1)
          .maybeSingle();
        // courses columns (verified): instructor_id, price, is_published —
        // there is NO is_free/status column.
        const { data: courseRow } = await supabase
          .from('courses')
          .select('instructor_id, price, is_published')
          .eq('id', quiz.course_id)
          .maybeSingle();
        const { data: redeemedCode } = await supabase
          .from('course_access_codes')
          .select('id')
          .eq('course_id', quiz.course_id)
          .eq('is_used', true)
          .eq('used_by', user.id)
          .limit(1)
          .maybeSingle();
        const allowed =
          !!accessRow || !!redeemedCode ||
          (courseRow && (courseRow.instructor_id === user.id ||
            (courseRow.is_published === true && (courseRow.price === 0 || courseRow.price == null))));
        if (!allowed) {
          return new Response(
            JSON.stringify({ error: 'You do not have access to this quiz' }),
            { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      } else {
        // Unit-scoped / standalone quizzes have no course enrollment model.
        // If the content is code-gated, require a successful
        // verify_access_code redemption recorded for this student.
        const { data: gate } = await supabase
          .from('content_access_settings')
          .select('requires_code')
          .eq('content_type', 'quiz')
          .eq('content_id', quizId)
          .maybeSingle();
        if (gate?.requires_code === true) {
          const { data: verification } = await supabase
            .from('access_code_verifications')
            .select('id, access_codes!inner(is_active)')
            .eq('was_successful', true)
            .eq('attempted_by_id', user.id)
            .eq('content_type', 'quiz')
            .eq('content_id', quizId)
            .eq('access_codes.is_active', true)
            .limit(1)
            .maybeSingle();
          if (!verification) {
            return new Response(
              JSON.stringify({ error: 'Access code required for this quiz' }),
              { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
        }
      }
    }

    // Attempt limit (max_attempts / attempts_allowed, 0/NULL = unlimited).
    const maxAttempts = quiz.max_attempts ?? quiz.attempts_allowed ?? null;
    if (maxAttempts && maxAttempts > 0) {
      const { count } = await supabase
        .from('quiz_attempts')
        .select('id', { count: 'exact', head: true })
        .eq('quiz_id', quizId)
        .eq('user_id', user.id);
      if ((count ?? 0) >= maxAttempts) {
        return new Response(
          JSON.stringify({ error: 'Maximum attempts reached' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Server-side timing: reuse an open attempt's started_at if present;
    // never trust client-supplied startedAt/timeTakenSeconds for grading
    // decisions (kept only as informational fields).
    const { data: openAttempt } = await supabase
      .from('quiz_attempts')
      .select('id, started_at')
      .eq('quiz_id', quizId)
      .eq('user_id', user.id)
      .is('finished_at', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    const serverStartedAt = openAttempt?.started_at ?? null;
    const serverTimeTaken = serverStartedAt
      ? Math.max(0, Math.floor((Date.now() - new Date(serverStartedAt).getTime()) / 1000))
      : null;

    // Server-side time enforcement: reject submissions past the quiz
    // duration + 60s grace, measured from the attempt row's started_at.
    const durationSec = (quiz.duration_seconds as number | null)
      ?? ((quiz.duration_minutes as number | null) ? (quiz.duration_minutes as number) * 60 : null);
    if (durationSec && durationSec > 0 && serverStartedAt
        && serverTimeTaken !== null && serverTimeTaken > durationSec + 60) {
      return new Response(
        JSON.stringify({ error: 'Time limit exceeded for this quiz' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Fetch display settings from quiz_display_settings (bypassing bugged quizzes cache)
    const { data: displaySettings } = await supabase
      .from('quiz_display_settings')
      .select('send_notification_on_release, results_released')
      .eq('quiz_id', quizId)
      .single();

    const { data: questions, error: questionsError } = await supabase
      .from('quiz_questions')
      .select('id, question, options, correct_answer, points')
      .eq('quiz_id', quizId)
      .order('order_index');

    if (questionsError) {
      return new Response(
        JSON.stringify({ error: 'Failed to fetch questions' }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (!questions || questions.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Quiz has no questions' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Normalize questions - parse options JSON and ensure correct_answer is preserved raw
    const normalizedQuestions = (questions || []).map(q => ({
      ...q,
      options: Array.isArray(q.options) ? q.options : (typeof q.options === 'string' ? JSON.parse(q.options) : []),
      // Keep raw correct_answer - we normalize it at comparison time
    }));

    // Grade-weight bookkeeping: score is points-based, percentages are 0-100.
    const maxPoints = normalizedQuestions.reduce((sum, q: any) => sum + (Number(q.points) || 1), 0);
    const pointsEarned = evaluatedAnswers.reduce((sum: number, a: any) => {
      if (!a.is_correct) return sum;
      const q = normalizedQuestions.find((nq: any) => String(nq.id) === String(a.question_id));
      return sum + (Number(q?.points) || 1);
    }, 0);
    const correctCount = evaluatedAnswers.filter((a: any) => a.is_correct).length;
    const percentage = maxPoints > 0 ? Math.round((pointsEarned / maxPoints) * 10000) / 100 : 0;
    const finishedAt = new Date().toISOString();

    const questionsById = new Map(normalizedQuestions.map(q => [String(q.id), q]));

    // BULLET-PROOF GRADING:
    // Use normalizeAnswer() for both correct_answer and selected_option.
    // This handles numeric indices, string numbers, "True"/"False", and letter strings.
    const evaluatedAnswers = answers.map((answer: any) => {
      const question = questionsById.get(String(answer.question_id));
      if (!question) {
        console.error(`[GRADING] Question not found for question_id=${answer.question_id}`);
        return {
          question_id: answer.question_id,
          selected_option: answer.selected_option,
          is_correct: false,
          _debug: `question_not_found`,
        };
      }

      const normalizedCorrect = normalizeAnswer(question.correct_answer);
      const normalizedSelected = normalizeAnswer(answer.selected_option);

      // Primary comparison: normalized strings
      let isCorrect = normalizedCorrect !== '' && normalizedSelected !== '' && normalizedCorrect === normalizedSelected;

      // Fallback: numeric comparison if both are valid numbers
      if (!isCorrect) {
        const numCorrect = Number(question.correct_answer);
        const numSelected = Number(answer.selected_option);
        if (Number.isFinite(numCorrect) && Number.isFinite(numSelected)) {
          isCorrect = numCorrect === numSelected;
        }
      }

      return {
        question_id: question.id,
        selected_option: answer.selected_option,
        is_correct: isCorrect,
        _debug: `correct="${question.correct_answer}"(n="${normalizedCorrect}") selected="${answer.selected_option}"(n="${normalizedSelected}") match=${isCorrect}`,
      };
    });

    const score = evaluatedAnswers.filter(a => a.is_correct).length;

    // Log counts only — never log correct answers or per-question details
    // (edge logs are readable by anyone with project log access).
    console.log(`[GRADING] quiz=${quizId} user=${userId.slice(0, 8)} score=${score}/${normalizedQuestions.length}`);

    // Strip debug info BEFORE persisting — _debug embeds the correct answer
    // and quiz_attempts rows are readable by the student via RLS.
    const cleanAnswers = evaluatedAnswers.map(({ _debug, ...rest }: any) => rest);

    const { data: attempt, error: attemptError } = await supabase
      .from('quiz_attempts')
      .insert({
        quiz_id: quizId,
        user_id: userId,
        score: pointsEarned,
        total_marks: maxPoints,
        total_questions: normalizedQuestions.length,
        percentage,
        percentage_score: percentage,
        correct_answers: correctCount,
        wrong_answers: normalizedQuestions.length - correctCount,
        answers: cleanAnswers,
        status: 'completed',
        started_at: serverStartedAt || startedAt || null,
        finished_at: finishedAt,
        completed_at: finishedAt,
        // Server-derived duration only — client timeTakenSeconds is not trusted.
        time_taken: serverTimeTaken,
        time_taken_seconds: serverTimeTaken,
      })
      .select()
      .single();

    if (attemptError) {
      console.error('[GRADING] Failed to save attempt:', attemptError.message);
      return new Response(
        JSON.stringify({ error: 'Failed to save quiz attempt' }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Send notification on immediate release (read from quiz_display_settings)
    if (quiz.results_visibility_mode === 'immediate') {
      const sendNotification = displaySettings?.send_notification_on_release !== false;

      if (sendNotification) {
        await supabase.from('notifications').insert({
          user_id: userId,
          title: 'Quiz Results Available',
          message: `Your results for "${quiz.title}" are out! You scored ${score}/${normalizedQuestions.length}.`,
          type: 'quiz_reminder',
          related_id: quizId,
          related_type: 'quiz',
        });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        attempt_id: attempt.id,
        score: pointsEarned,
        total_questions: normalizedQuestions.length,
        answers: cleanAnswers,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error) {
    console.error('Error evaluating quiz answers:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
