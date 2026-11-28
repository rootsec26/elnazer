import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { withSessionRecovery, logSupabaseError } from "../lib/sessionGuard";

/**
 * Shared quiz-submission persistence for QuizExamPage and QuizPlayer.
 *
 * - Grades/persists server-side via submit_quiz_attempt RPC, with the
 *   evaluate-quiz-answers Edge Function as fallback.
 * - Pending submissions live in localStorage keyed by user+quiz, so they
 *   survive reloads, redirects and browser restarts.
 * - Resubmits are idempotent: if the open attempt row is already finished
 *   (response lost after commit) we detect it and report saved instead of
 *   inserting a duplicate row.
 * - In-progress answer drafts also live in localStorage so an expired
 *   session can redirect to /login without losing the exam.
 */

export interface QuizAnswerPayload {
  question_id: string;
  selected_option: number | null;
}

export interface QuizSubmission {
  quizId: string;
  userId: string;
  answers: QuizAnswerPayload[];
  startedAt: string | null;
  finishedAt: string;
  timeTakenSeconds: number | null;
  cheatViolations?: number;
  attemptId?: string | null;
  savedAt: number;
}

export interface QuizDraft {
  quizId: string;
  userId: string;
  answers: Record<string, number>;
  startedAt: string | null;
  savedAt: number;
}

export type QuizSaveStatus = "idle" | "saving" | "saved" | "failed";

export interface PersistResult {
  saved: boolean;
  attemptId?: string;
  score?: number;
  total?: number;
  alreadySaved?: boolean;
  results?: {
    question_id: string;
    selected_option: number | null;
    is_correct: boolean;
    points_earned: number;
  }[];
}

const pendingKey = (userId: string, quizId: string) =>
  `quiz_pending_submit:${userId}:${quizId}`;
const draftKey = (userId: string, quizId: string) =>
  `quiz_draft:${userId}:${quizId}`;

function storageGet<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function storageSet(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // quota / private mode — non-fatal
  }
}

function storageRemove(key: string) {
  try {
    localStorage.removeItem(key);
  } catch { /* noop */ }
}

export function readPendingSubmission(
  userId: string,
  quizId: string
): QuizSubmission | null {
  const payload = storageGet<QuizSubmission>(pendingKey(userId, quizId));
  // Never trust a payload that belongs to a different account.
  if (!payload || payload.userId !== userId || payload.quizId !== quizId) {
    if (payload) storageRemove(pendingKey(userId, quizId));
    return null;
  }
  return payload;
}

export function clearPendingSubmission(userId: string, quizId: string) {
  storageRemove(pendingKey(userId, quizId));
}

export function readQuizDraft(userId: string, quizId: string): QuizDraft | null {
  const draft = storageGet<QuizDraft>(draftKey(userId, quizId));
  if (!draft || draft.userId !== userId || draft.quizId !== quizId) {
    if (draft) storageRemove(draftKey(userId, quizId));
    return null;
  }
  return draft;
}

export function writeQuizDraft(
  userId: string,
  quizId: string,
  draft: { answers: Record<string, number>; startedAt: string | null }
) {
  storageSet(draftKey(userId, quizId), {
    quizId,
    userId,
    answers: draft.answers,
    startedAt: draft.startedAt,
    savedAt: Date.now(),
  } satisfies QuizDraft);
}

export function clearQuizDraft(userId: string, quizId: string) {
  storageRemove(draftKey(userId, quizId));
}

interface UseQuizSubmissionArgs {
  userId: string | null | undefined;
  quizId: string | null | undefined;
}

export function useQuizSubmission({ userId, quizId }: UseQuizSubmissionArgs) {
  const [saveStatus, setSaveStatus] = useState<QuizSaveStatus>("idle");
  const [isRetrying, setIsRetrying] = useState(false);
  const inFlightRef = useRef(false);

  /**
   * Idempotency guard: before resubmitting, check whether the attempt is
   * already finished (e.g. previous request committed but the response was
   * lost). Returns the stored score when it is.
   */
  const findAlreadyFinished = useCallback(
    async (sub: QuizSubmission): Promise<PersistResult | null> => {
      try {
        if (sub.attemptId) {
          const { data, error } = await supabase
            .from("quiz_attempts")
            .select("id, finished_at, score, total_questions")
            .eq("id", sub.attemptId)
            .maybeSingle();
          if (!error && data?.finished_at) {
            return {
              saved: true,
              alreadySaved: true,
              attemptId: data.id,
              score: typeof data.score === "number" ? data.score : undefined,
              total: data.total_questions ?? undefined,
            };
          }
          return null; // attempt still open (or row missing) -> proceed
        }
        // No attemptId (QuizPlayer): look for a finished attempt for this
        // quiz+user whose finished_at is at/after our submission time
        // (small tolerance for clock skew).
        const finishedAtMs = new Date(sub.finishedAt).getTime();
        if (!Number.isFinite(finishedAtMs)) return null;
        const { data, error } = await supabase
          .from("quiz_attempts")
          .select("id, finished_at, score, total_questions")
          .eq("quiz_id", sub.quizId)
          .eq("user_id", sub.userId)
          .not("finished_at", "is", null)
          .gte("finished_at", new Date(finishedAtMs - 120_000).toISOString())
          .order("finished_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!error && data?.finished_at) {
          return {
            saved: true,
            alreadySaved: true,
            attemptId: data.id,
            score: typeof data.score === "number" ? data.score : undefined,
            total: data.total_questions ?? undefined,
          };
        }
      } catch (err) {
        logSupabaseError("useQuizSubmission already-saved check", err);
      }
      return null;
    },
    []
  );

  const persist = useCallback(
    async (sub: QuizSubmission): Promise<PersistResult> => {
      const already = await findAlreadyFinished(sub);
      if (already) return already;

      const answersJson = JSON.parse(JSON.stringify(sub.answers));

      // 1) Primary: server-side grading RPC.
      try {
        const data = await withSessionRecovery(async () => {
          const { data: rpcData, error } = await supabase.rpc("submit_quiz_attempt", {
            p_quiz_id: sub.quizId,
            p_answers: answersJson,
            p_started_at: sub.startedAt,
            p_finished_at: sub.finishedAt,
            p_time_taken_seconds: sub.timeTakenSeconds,
            p_cheat_violations: sub.cheatViolations ?? 0,
            p_attempt_id: sub.attemptId ?? null,
          });
          if (error) throw error;
          return rpcData;
        });

        // Idempotent replay: the RPC detected the attempt was already
        // finished and returned the STORED grade (results is empty).
        // Trust `already_saved` — never depend on results.length.
        if ((data as any)?.already_saved === true) {
          const replay = data as {
            attempt_id: string;
            score: number;
            total: number;
            percentage?: number;
          };
          return {
            saved: true,
            alreadySaved: true,
            attemptId: replay.attempt_id,
            score: typeof replay.score === "number" ? replay.score : undefined,
            total: replay.total,
          };
        }

        const result = data as {
          attempt_id: string;
          score: number;
          total: number;
          results: PersistResult["results"];
        };
        return {
          saved: true,
          attemptId: result.attempt_id,
          score: result.score,
          total: result.total,
          results: result.results ?? [],
        };
      } catch (rpcErr) {
        logSupabaseError("useQuizSubmission submit_quiz_attempt RPC", rpcErr);
      }

      // 2) Fallback: Edge Function (service_role grading + insert).
      try {
        const fnData = await withSessionRecovery(async () => {
          const { data, error } = await supabase.functions.invoke("evaluate-quiz-answers", {
            body: {
              quizId: sub.quizId,
              userId: sub.userId,
              answers: sub.answers,
              startedAt: sub.startedAt,
              finishedAt: sub.finishedAt,
              timeTakenSeconds: sub.timeTakenSeconds,
            },
          });
          if (error) throw error;
          if (data?.error) {
            const e: any = new Error(data.error);
            e.status = data.status ?? 500;
            throw e;
          }
          return data;
        });
        if (fnData?.attempt_id) {
          return { saved: true, attemptId: fnData.attempt_id };
        }
      } catch (fnErr) {
        logSupabaseError("useQuizSubmission evaluate-quiz-answers fallback", fnErr);
      }

      return { saved: false };
    },
    [findAlreadyFinished]
  );

  /** Persist a finished submission; manages pending-storage + status. */
  const submit = useCallback(
    async (sub: QuizSubmission): Promise<PersistResult> => {
      if (inFlightRef.current) {
        // A retry is already running — report current status instead of
        // double-submitting.
        return { saved: saveStatus === "saved" };
      }
      inFlightRef.current = true;
      setSaveStatus("saving");
      try {
        const res = await persist(sub);
        if (userId && quizId) {
          if (res.saved) {
            clearPendingSubmission(userId, quizId);
            clearQuizDraft(userId, quizId);
            setSaveStatus("saved");
          } else {
            storageSet(pendingKey(userId, quizId), { ...sub, savedAt: Date.now() });
            setSaveStatus("failed");
          }
        } else if (res.saved) {
          setSaveStatus("saved");
        } else {
          setSaveStatus("failed");
        }
        return res;
      } finally {
        inFlightRef.current = false;
      }
    },
    [persist, saveStatus, userId, quizId]
  );

  /** Retry the stored pending submission (manual button / online event). */
  const retryPending = useCallback(async (): Promise<PersistResult | null> => {
    if (!userId || !quizId || isRetrying) return null;
    const payload = readPendingSubmission(userId, quizId);
    if (!payload) return null;

    setIsRetrying(true);
    try {
      const res = await persist(payload);
      if (res.saved) {
        clearPendingSubmission(userId, quizId);
        setSaveStatus("saved");
      }
      return res;
    } finally {
      setIsRetrying(false);
    }
  }, [userId, quizId, isRetrying, persist]);

  // Auto-retry once the browser regains connectivity.
  useEffect(() => {
    if (saveStatus !== "failed") return;
    const onOnline = () => {
      void retryPending();
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [saveStatus, retryPending]);

  // On mount: silently retry a leftover pending submission.
  const resumedRef = useRef(false);
  useEffect(() => {
    if (!userId || !quizId || resumedRef.current) return;
    resumedRef.current = true;
    const payload = readPendingSubmission(userId, quizId);
    if (!payload) return;
    void (async () => {
      const res = await persist(payload);
      if (res.saved) {
        clearPendingSubmission(userId, quizId);
        setSaveStatus("saved");
      }
    })();
  }, [userId, quizId, persist]);

  return {
    saveStatus,
    setSaveStatus,
    isRetrying,
    submit,
    persist,
    retryPending,
  };
}
