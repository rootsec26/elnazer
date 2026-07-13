import { supabase } from './supabase';


export interface QuizData {
    title: string;
    description?: string;
    summary_id?: string | null;
    questions: {
        question: string;
        options: string[];
        imageUrl?: string;
    }[];
}

export class QuizService {
    // Save a generated quiz to the database
    async saveQuiz(userId: string, quizData: QuizData, sourceType: string = 'ai_generated') {
        // 1. Create the quiz record
        const { data: quiz, error: quizError } = await supabase
            .from('quizzes')
            .insert({
                title: quizData.title,
                description: quizData.description,
                summary_id: quizData.summary_id,
                user_id: userId,
                source_type: sourceType
            })
            .select()
            .single();

        if (quizError) throw quizError;

        // 2. Create the questions
        const questionsToInsert = quizData.questions.map((q, index) => ({
            quiz_id: quiz.id,
            question_text: q.question,
            options: q.options,
            image_url: q.imageUrl,
            order_index: index
        }));

        const { error: questionsError } = await supabase
            .from('quiz_questions')
            .insert(questionsToInsert);

        if (questionsError) throw questionsError;

        return quiz.id;
    }

    // Fetch a quiz and its questions
    async getQuiz(quizId: string) {
        const { data: quiz, error: quizError } = await supabase
            .from('quizzes')
            .select('*')
            .eq('id', quizId)
            .single();

        if (quizError) throw quizError;
        if (!quiz) throw new Error('Quiz not found');

        const { data: questions, error: questionsError } = await supabase
            .from('quiz_questions')
            .select('id, quiz_id, question_text, options, image_url, order_index')
            .eq('quiz_id', quizId)
            .order('order_index');

        if (questionsError) throw questionsError;

        const normalizedQuestions = (questions || []).map(q => ({
            ...q,
            options: Array.isArray(q.options) ? q.options : (typeof q.options === 'string' ? JSON.parse(q.options) : []),
        }));

        return { quiz, questions: normalizedQuestions };
    }

    // Submit a quiz attempt
    async submitAttempt(
        quizId: string,
        userId: string,
        score: number,
        totalQuestions: number,
        answers: any[],
        startedAt?: string,
        finishedAt?: string,
        timeTakenSeconds?: number
    ) {
        const { error } = await supabase.from('quiz_attempts').insert({
            quiz_id: quizId,
            user_id: userId,
            score,
            total_questions: totalQuestions,
            answers,
            started_at: startedAt ?? null,
            finished_at: finishedAt ?? null,
            time_taken_seconds: typeof timeTakenSeconds === 'number' ? timeTakenSeconds : null,
        });

        if (error) throw error;
    }

    // Server-side quiz submission via RPC (secure grading)
    async submitAttemptSecure(
        quizId: string,
        answers: { question_id: string; selected_option: number }[],
        options?: {
            startedAt?: string;
            finishedAt?: string;
            timeTakenSeconds?: number;
            cheatViolations?: number;
        }
    ) {
        const { data, error } = await supabase.rpc('submit_quiz_attempt', {
            p_quiz_id: quizId,
            p_answers: JSON.parse(JSON.stringify(answers)),
            p_started_at: options?.startedAt ?? null,
            p_finished_at: options?.finishedAt ?? null,
            p_time_taken_seconds: options?.timeTakenSeconds ?? null,
            p_cheat_violations: options?.cheatViolations ?? 0,
        });

        if (error) throw error;
        return data as {
            attempt_id: string;
            score: number;
            total: number;
            results: { question_id: string; selected_option: number | null; is_correct: boolean; points_earned: number }[];
        };
    }

    // Get user's quiz history
    async getUserAttempts(userId: string) {
        const { data, error } = await supabase
            .from('quiz_attempts')
            .select('*, quizzes(title)')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });

        if (error) throw error;
        return data;
    }
}

export const quizService = new QuizService();
