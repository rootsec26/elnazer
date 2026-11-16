import { useCallback } from 'react';
import { supabase } from '../lib/supabase';

// Types mirror supabase/migrations_manual/91_student_360.sql

export interface StudentSearchRow {
  user_id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  academic_level: string;
  registered_at: string;
  last_sign_in_at: string | null;
  enrollments_count: number;
  active_enrollments: number;
  expired_enrollments: number;
  quizzes_taken: number;
  avg_quiz_score: number;
  videos_completed: number;
  watch_seconds: number;
  last_activity_at: string | null;
  is_banned: boolean;
}

export interface StudentSearchParams {
  search?: string;
  courseId?: string | null;
  status?: '' | 'active' | 'expired' | 'banned' | 'inactive';
  level?: string;
  inactiveDays?: number | null;
  sort?: 'name' | 'email' | 'registered_at' | 'last_sign_in' | 'avg_score' | 'quizzes' | 'courses';
  dir?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface StudentSearchResult {
  total: number;
  page: number;
  page_size: number;
  rows: StudentSearchRow[];
}

export interface StudentOverview {
  profile: {
    user_id: string;
    email: string;
    registered_at: string;
    last_sign_in_at: string | null;
    email_confirmed: boolean;
    first_name: string;
    last_name: string;
    student_phone: string;
    parent_phone: string;
    academic_level: string;
    secondary_level: string;
    avatar_url: string;
    full_name: string;
  };
  account: {
    is_banned: boolean;
    active_bans: {
      id: string; ban_type: string; ban_reason: string;
      banned_at: string; ban_expires_at: string | null; is_active: boolean;
    }[];
    aura_paused_until: string | null;
    aura_flags_count: number;
  };
  stats: {
    enrollments_total: number;
    enrollments_active: number;
    lectures_completed: number;
    lectures_in_progress: number;
    watch_seconds: number;
    quizzes_taken: number;
    avg_quiz_score: number | null;
    files_opened: number;
    last_activity_at: string | null;
  };
  aura: {
    tutor_sessions: number;
    tutor_sessions_completed: number;
    verdicts: number;
    badges_awarded: number;
    free_conversations: number;
    free_messages: number;
    flags_count: number;
  };
  recent_activity: {
    at: string;
    kind: string;
    label: string;
    detail: string | null;
  }[];
}

export interface ProgressItem {
  kind: 'video' | 'summary' | 'file';
  id: string;
  title: string;
  unit_name: string;
  order_index: number | null;
  is_completed: boolean;
  progress_percentage: number;
  watched_seconds: number;
  last_watched_at: string | null;
  duration: number | null;
  file_size?: number | null;
}

export interface ProgressCourse {
  enrollment_id: string;
  course_id: string;
  status: string;
  enrolled_at: string;
  course_title: string;
  items: ProgressItem[];
  completed_count: number;
  total_count: number;
}

export interface QuizAttemptRow {
  attempt_id: string;
  quiz_id: string;
  score: number;
  total_questions: number;
  started_at: string | null;
  finished_at: string | null;
  time_taken_seconds: number | null;
  created_at: string;
  attempt_no: number;
  attempts_for_quiz: number;
  quiz_title: string;
  subject: string;
  unit_name: string;
  percentage: number;
}

export interface StudentProgress {
  courses: ProgressCourse[];
  quiz_attempts: QuizAttemptRow[];
}

export interface QuizAttemptReview {
  attempt: {
    id: string; quiz_id: string; score: number; total_questions: number;
    started_at: string | null; finished_at: string | null; time_taken_seconds: number | null;
  };
  questions: {
    question_id: string;
    ord: number;
    question: string;
    options: unknown;
    correct_answer: number;
    explanation: string | null;
    selected_option: number | null;
    is_correct: boolean | null;
  }[];
}

export interface AdminStudentNote {
  id: string;
  student_id: string;
  admin_id: string;
  note: string;
  created_at: string;
  updated_at: string;
}

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name as never, args as never);
  if (error) throw error;
  const payload = data as { error?: string } | null;
  if (payload && typeof payload === 'object' && 'error' in payload && payload.error) {
    throw new Error(payload.error);
  }
  return data as T;
}

export function useStudent360() {
  const searchStudents = useCallback(async (params: StudentSearchParams): Promise<StudentSearchResult> => {
    return rpc<StudentSearchResult>('admin_student_search', {
      p_search: params.search ?? '',
      p_course_id: params.courseId ?? null,
      p_status: params.status ?? '',
      p_level: params.level ?? '',
      p_inactive_days: params.inactiveDays ?? null,
      p_sort: params.sort ?? 'registered_at',
      p_dir: params.dir ?? 'desc',
      p_page: params.page ?? 1,
      p_page_size: params.pageSize ?? 25,
    });
  }, []);

  const getOverview = useCallback(async (studentId: string): Promise<StudentOverview> => {
    return rpc<StudentOverview>('admin_student_overview', { p_student_id: studentId });
  }, []);

  const getProgress = useCallback(async (studentId: string): Promise<StudentProgress> => {
    return rpc<StudentProgress>('admin_student_progress', { p_student_id: studentId });
  }, []);

  const getQuizReview = useCallback(async (attemptId: string): Promise<QuizAttemptReview> => {
    return rpc<QuizAttemptReview>('admin_quiz_attempt_review', { p_attempt_id: attemptId });
  }, []);

  const enrollStudent = useCallback(async (studentId: string, courseId: string) => {
    return rpc<{ ok: boolean; enrollment_id?: string }>('admin_enroll_student', {
      p_student_id: studentId, p_course_id: courseId,
    });
  }, []);

  const unenrollStudent = useCallback(async (studentId: string, courseId: string) => {
    return rpc<{ ok: boolean }>('admin_unenroll_student', {
      p_student_id: studentId, p_course_id: courseId,
    });
  }, []);

  const banStudent = useCallback(async (studentId: string, reason: string, durationDays: number | null, isPermanent: boolean) => {
    const { data, error } = await supabase.rpc('ban_student' as never, {
      target_user: studentId,
      ban_reason: reason,
      duration_days: durationDays,
      is_permanent: isPermanent,
    } as never);
    if (error) throw error;
    return data;
  }, []);

  const liftBan = useCallback(async (banId: string) => {
    const { data, error } = await supabase.rpc('lift_ban' as never, { ban_id: banId } as never);
    if (error) throw error;
    return data;
  }, []);

  // ---- admin notes (RLS: admin-only) ----
  const fetchNotes = useCallback(async (studentId: string): Promise<AdminStudentNote[]> => {
    const { data, error } = await supabase
      .from('admin_student_notes')
      .select('id, student_id, admin_id, note, created_at, updated_at')
      .eq('student_id', studentId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []) as AdminStudentNote[];
  }, []);

  const addNote = useCallback(async (studentId: string, note: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('not_authenticated');
    const { error } = await supabase.from('admin_student_notes').insert({
      student_id: studentId,
      admin_id: user.id,
      note: note.trim(),
    });
    if (error) throw error;
  }, []);

  const updateNote = useCallback(async (noteId: string, note: string) => {
    const { error } = await supabase
      .from('admin_student_notes')
      .update({ note: note.trim(), updated_at: new Date().toISOString() })
      .eq('id', noteId);
    if (error) throw error;
  }, []);

  const deleteNote = useCallback(async (noteId: string) => {
    const { error } = await supabase.from('admin_student_notes').delete().eq('id', noteId);
    if (error) throw error;
  }, []);

  return {
    searchStudents,
    getOverview,
    getProgress,
    getQuizReview,
    enrollStudent,
    unenrollStudent,
    banStudent,
    liftBan,
    fetchNotes,
    addNote,
    updateNote,
    deleteNote,
  };
}
