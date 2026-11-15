import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { QuizPerformanceReport } from './QuizPerformanceReport';
import { useQuizAnalytics } from '../hooks/useQuizAnalytics';
import { useLanguage } from '../contexts/LanguageContext';
import { supabase } from '../lib/supabase';
import { Loader2, AlertCircle } from 'lucide-react';
import { Button } from './ui';

interface QuizResultsWithReportProps {
  attemptId: string;
  quizId: string;
  quizTitle: string;
  score: number;
  totalQuestions: number;
  answers: Array<{
    question_id: string;
    selected_option: number;
    is_correct: boolean;
    time_spent_seconds?: number;
  }>;
  questions: Array<{
    id: string;
    question: string;
    explanation?: string;
  }>;
  timeTakenSeconds: number;
  endedByTimeout: boolean;
  onRetake: () => void;
  onClose: () => void;
}

export const QuizResultsWithReport: React.FC<QuizResultsWithReportProps> = ({
  attemptId,
  quizId,
  quizTitle,
  score,
  totalQuestions,
  answers,
  questions,
  timeTakenSeconds,
  endedByTimeout,
  onRetake,
  onClose
}) => {
  const navigate = useNavigate();
  const { language, t, dir } = useLanguage();
  const { fetchPerformanceReport, recordAttemptDetails, report, loading, error } = useQuizAnalytics();
  const [isRecording, setIsRecording] = useState(true);
  const [recordingError, setRecordingError] = useState<string | null>(null);

  // Record detailed attempt data and fetch report
  useEffect(() => {
    const processAttempt = async () => {
      try {
        // Record each answer with details
        const detailedAnswers = answers.map((answer, index) => {
          const question = questions.find(q => q.id === answer.question_id);
          return {
            questionId: answer.question_id,
            selectedAnswer: answer.selected_option,
            isCorrect: answer.is_correct,
            timeSpentSeconds: answer.time_spent_seconds || Math.ceil(timeTakenSeconds / totalQuestions),
            confidenceLevel: answer.is_correct ? ('high' as const) : ('low' as const)
          };
        });

        await recordAttemptDetails(attemptId, detailedAnswers);
        
        // Fetch the performance report
        await fetchPerformanceReport(attemptId);
        
        setIsRecording(false);
      } catch (err) {
        console.error('Error processing quiz attempt:', err);
        setRecordingError(language === "ar" ? 'حصلت مشكلة في إنشاء تقرير الأداء' : 'Failed to generate performance report');
        setIsRecording(false);
      }
    };

    processAttempt();
  }, [attemptId, answers, questions, timeTakenSeconds, totalQuestions, recordAttemptDetails, fetchPerformanceReport]);

  // Handle retake
  const handleRetakeQuiz = () => {
    onRetake();
  };

  // Handle review weak points
  const handleReviewWeakPoints = () => {
    navigate('/weak-points');
  };

  // Handle share results
  const handleShareResults = () => {
    // Create shareable summary
    const shareText = language === "ar"
      ? `حصلت على ${Math.round((score / totalQuestions) * 100)}% في "${quizTitle}"! 🎓`
      : `I scored ${Math.round((score / totalQuestions) * 100)}% on "${quizTitle}"! 🎓`;
    
    if (navigator.share) {
      navigator.share({
        title: language === "ar" ? 'نتائج الاختبار' : 'Quiz Results',
        text: shareText,
        url: window.location.href
      });
    } else {
      navigator.clipboard.writeText(shareText);
      alert(language === "ar" ? 'تم نسخ النتائج إلى الحافظة!' : 'Results copied to clipboard!');
    }
  };

  // Show loading state while recording
  if (isRecording || loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
          className="relative w-24 h-24"
        >
          <div className="absolute inset-0 rounded-full border-4 border-gray-800" />
          <div className="absolute inset-0 rounded-full border-4 border-t-amber-500 border-r-transparent border-b-transparent border-l-transparent" />
          <div 
            className="absolute inset-2 rounded-full border-4 border-t-cyan-500 border-r-transparent border-b-transparent border-l-transparent"
            style={{ animationDirection: 'reverse', animationDuration: '3s' }}
          />
        </motion.div>
        <motion.p
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="mt-6 text-lg text-gray-400 dark:text-gray-500 font-medium"
        >
          {language === "ar" ? "بن تحليل أدائك..." : "Analyzing your performance..."}
        </motion.p>
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
          {language === "ar" ? "بنولّد رؤى وتوصيات مفصلة" : "Generating detailed insights and recommendations"}
        </p>
      </div>
    );
  }

  // Show error state
  if (recordingError || error) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-8">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="w-20 h-20 rounded-full bg-red-500/20 flex items-center justify-center mb-4"
        >
          <AlertCircle className="w-10 h-10 text-red-400" />
        </motion.div>
        <h3 className="text-xl font-semibold text-white mb-2">
          {language === "ar" ? "مش قادر على إنشاء التقرير" : "Couldn't Generate Report"}
        </h3>
        <p className="text-gray-400 dark:text-gray-500 text-center mb-6 max-w-md">
          {recordingError || error || (language === "ar" ? 'حصلت مشكلة أثناء تحليل نتائج اختبارك.' : 'An error occurred while analyzing your quiz results.')}
        </p>
        <div className="flex gap-3">
          <Button
            onClick={() => window.location.reload()}
            variant="outline"
            className="border-gray-700 text-gray-400 dark:text-gray-500 hover:text-white"
          >
            {language === "ar" ? "جرّب تاني" : "Try Again"}
          </Button>
          <Button
            onClick={onClose}
            className="bg-gradient-to-r from-amber-500 to-yellow-600 text-black font-semibold"
          >
            {language === "ar" ? "ارجع لـ الاختبارات" : "Back to Quizzes"}
          </Button>
        </div>
      </div>
    );
  }

  // Show the performance report
  if (report) {
    return (
      <AnimatePresence mode="wait">
        <motion.div
          key="report"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <QuizPerformanceReport
            report={report}
            onRetakeQuiz={handleRetakeQuiz}
            onReviewWeakPoints={handleReviewWeakPoints}
            onShareResults={handleShareResults}
          />
        </motion.div>
      </AnimatePresence>
    );
  }

  // Fallback - should not reach here normally
  return null;
};

export default QuizResultsWithReport;
