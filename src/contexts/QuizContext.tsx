import React, { createContext, useContext, useState, useCallback, useRef, ReactNode } from "react";

// Question status types
export type QuestionStatus = "unvisited" | "visited" | "answered" | "marked";

export interface Question {
  id: string;
  question_text: string;
  options: string[];
  correct_option: number;
  explanation?: string;
  image_url?: string;
  points: number;
  order_index: number;
}

export interface QuizState {
  currentQuestionIndex: number;
  answers: Record<string, number>; // questionId -> selectedOptionIndex
  markedQuestions: Set<string>;
  questionStatuses: Record<string, QuestionStatus>;
  visitedQuestions: Set<string>;
}

interface QuizContextType {
  state: QuizState;
  questions: Question[];
  quizTitle: string;
  quizDuration: number;
  setCurrentQuestion: (index: number) => void;
  selectOption: (questionId: string, optionIndex: number) => void;
  clearResponse: (questionId: string) => void;
  toggleMarkQuestion: (questionId: string) => void;
  markAsVisited: (questionId: string) => void;
  goToNext: () => void;
  goToPrevious: () => void;
  getQuestionStatus: (questionId: string) => QuestionStatus;
  getOverview: () => {
    total: number;
    visited: number;
    notVisited: number;
    answered: number;
    notAnswered: number;
    markedForReview: number;
  };
  getAnswers: () => Record<string, number>;
  setQuestions: (questions: Question[]) => void;
  setQuizTitle: (title: string) => void;
  setQuizDuration: (seconds: number) => void;
  resetQuiz: () => void;
}

const QuizContext = createContext<QuizContextType | undefined>(undefined);

export function useQuizContext() {
  const context = useContext(QuizContext);
  if (!context) {
    throw new Error("useQuizContext must be used within QuizProvider");
  }
  return context;
}

interface QuizProviderProps {
  children: ReactNode;
}

export function QuizProvider({ children }: QuizProviderProps) {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [quizTitle, setQuizTitle] = useState("");
  const [quizDuration, setQuizDuration] = useState(600);

  const [state, setState] = useState<QuizState>({
    currentQuestionIndex: 0,
    answers: {},
    markedQuestions: new Set(),
    questionStatuses: {},
    visitedQuestions: new Set(),
  });

  // Ref to always have access to latest state (avoids stale closures)
  const stateRef = useRef(state);
  stateRef.current = state;

  const setCurrentQuestion = useCallback((index: number) => {
    setState((prev) => ({
      ...prev,
      currentQuestionIndex: index,
    }));
  }, []);

  const selectOption = useCallback((questionId: string, optionIndex: number) => {
    setState((prev) => ({
      ...prev,
      answers: {
        ...prev.answers,
        [questionId]: optionIndex,
      },
      questionStatuses: {
        ...prev.questionStatuses,
        [questionId]: "answered",
      },
    }));
  }, []);

  const clearResponse = useCallback((questionId: string) => {
    setState((prev) => {
      const newAnswers = { ...prev.answers };
      delete newAnswers[questionId];
      return {
        ...prev,
        answers: newAnswers,
        questionStatuses: {
          ...prev.questionStatuses,
          [questionId]: "visited",
        },
      };
    });
  }, []);

  const toggleMarkQuestion = useCallback((questionId: string) => {
    setState((prev) => {
      const newMarked = new Set(prev.markedQuestions);
      const newStatuses = { ...prev.questionStatuses };

      if (newMarked.has(questionId)) {
        newMarked.delete(questionId);
        // Restore previous status if unmarking
        if (prev.answers[questionId] !== undefined) {
          newStatuses[questionId] = "answered";
        } else {
          newStatuses[questionId] = "visited";
        }
      } else {
        newMarked.add(questionId);
        newStatuses[questionId] = "marked";
      }

      return {
        ...prev,
        markedQuestions: newMarked,
        questionStatuses: newStatuses,
      };
    });
  }, []);

  const markAsVisited = useCallback((questionId: string) => {
    setState((prev) => {
      // Don't override answered or marked status
      const currentStatus = prev.questionStatuses[questionId];
      if (currentStatus === "answered" || currentStatus === "marked") {
        return prev;
      }

      const newVisited = new Set(prev.visitedQuestions);
      newVisited.add(questionId);

      return {
        ...prev,
        visitedQuestions: newVisited,
        questionStatuses: {
          ...prev.questionStatuses,
          [questionId]: "visited",
        },
      };
    });
  }, []);

  const goToNext = useCallback(() => {
    setState((prev) => ({
      ...prev,
      currentQuestionIndex: Math.min(prev.currentQuestionIndex + 1, questions.length - 1),
    }));
  }, [questions.length]);

  const goToPrevious = useCallback(() => {
    setState((prev) => ({
      ...prev,
      currentQuestionIndex: Math.max(prev.currentQuestionIndex - 1, 0),
    }));
  }, []);

  const getQuestionStatus = useCallback(
    (questionId: string): QuestionStatus => {
      return state.questionStatuses[questionId] || "unvisited";
    },
    [state.questionStatuses]
  );

  const getOverview = useCallback(() => {
    const total = questions.length;
    const visited = state.visitedQuestions.size;
    const answered = Object.keys(state.answers).length;
    const markedForReview = state.markedQuestions.size;

    return {
      total,
      visited,
      notVisited: total - visited,
      answered,
      notAnswered: visited - answered,
      markedForReview,
    };
  }, [questions.length, state.visitedQuestions, state.answers, state.markedQuestions]);

  const resetQuiz = useCallback(() => {
    setState({
      currentQuestionIndex: 0,
      answers: {},
      markedQuestions: new Set(),
      questionStatuses: {},
      visitedQuestions: new Set(),
    });
  }, []);

  // Get answers directly from ref (always current, no stale closure issues)
  const getAnswers = useCallback((): Record<string, number> => {
    return { ...stateRef.current.answers };
  }, []);

  const value: QuizContextType = {
    state,
    questions,
    quizTitle,
    quizDuration,
    setCurrentQuestion,
    selectOption,
    clearResponse,
    toggleMarkQuestion,
    markAsVisited,
    goToNext,
    goToPrevious,
    getQuestionStatus,
    getOverview,
    getAnswers,
    setQuestions,
    setQuizTitle,
    setQuizDuration,
    resetQuiz,
  };

  return <QuizContext.Provider value={value}>{children}</QuizContext.Provider>;
}
