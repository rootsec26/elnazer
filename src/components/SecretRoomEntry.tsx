import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useLanguage } from '../contexts/LanguageContext';
import YouTubeThumbnailPlayer from './YouTubeThumbnailPlayer';
import toast from 'react-hot-toast';
import {
  Shield, Star, Zap, Trophy, Flame, Play, Brain, Video, CheckCircle, Plus, Trash2, X, Award
} from 'lucide-react';
import { getYouTubeEmbedUrl } from '../utils/youtube';
import { motion, AnimatePresence } from 'framer-motion';

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────
export function getGradeId(level: string | undefined): string | null {
  if (level === '1st Secondary') return 'Grade10';
  if (level === '2nd Secondary') return 'Grade11';
  if (level === '3rd Secondary') return 'Grade12';
  return null;
}

export function getGradeLabel(level: string | undefined): string {
  if (level === '1st Secondary') return '1st Secondary';
  if (level === '2nd Secondary') return '2nd Secondary';
  if (level === '3rd Secondary') return '3rd Secondary';
  return 'Not Specified';
}

export const SESSION_KEY = 'secret_room_unlocked_grade';

export interface SecretRoomContentItem {
  id: string;
  title: string;
  description: string | null;
  content_type: 'video' | 'pdf' | 'link' | 'message' | 'quiz';
  content_url: string | null;
  content_data: {
    academic_year?: string;
    quiz_question?: string;
    quiz_options?: string[];
    quiz_correct_answer?: string;
    points_rewarded?: number;
  } | null;
  created_at: string;
}

export interface SecretTipItem {
  id: string;
  tip_text: string;
  academic_year: string;
  created_at: string;
  created_by: string | null;
}

// Result returned by the submit_secret_room_quiz RPC. Grading, points and
// level are computed server-side — the client never sends points or the
// correct answer.
export interface SecretQuizSubmitResult {
  success: boolean;
  is_correct: boolean;
  already_completed?: boolean;
  points_earned: number;
  correct_answer?: string;
  points?: number;
  level?: number;
  streak_days?: number;
  error?: string;
}
// ─────────────────────────────────────────────
// Sub-Components
// ─────────────────────────────────────────────

// Gamification header bar
function GamificationHeader({ 
  points, 
  level, 
  streak = 0 
}: { 
  points: number; 
  level: number; 
  streak?: number 
}) {
  const { language, t, dir } = useLanguage();
  const nextLevelPoints = Math.pow(level * 10, 2);
  const prevLevelPoints = Math.pow((level - 1) * 10, 2);
  const levelProgressPoints = points - prevLevelPoints;
  const levelTargetPoints = nextLevelPoints - prevLevelPoints;
  const progressPercent = Math.min(100, Math.max(0, (levelProgressPoints / (levelTargetPoints || 1)) * 100));
  const isHighStreak = streak >= 5;

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-2xl p-4 sm:p-5 mb-6"
      style={{
        background: 'linear-gradient(135deg, #1a0f2e 0%, #111111 60%, #0d0d1a 100%)',
        border: '1px solid rgba(168,85,247,0.3)',
        boxShadow: '0 0 40px rgba(168,85,247,0.08)'
      }}
    >
      {/* BG shimmer */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <motion.div
          animate={{ x: ['-100%', '200%'] }}
          transition={{ duration: 5, repeat: Infinity, ease: 'linear', repeatDelay: 3 }}
          className="absolute top-0 left-0 w-1/3 h-full"
          style={{ background: 'linear-gradient(90deg, transparent, rgba(168,85,247,0.05), transparent)' }}
        />
      </div>

      <div className="relative z-10 flex flex-wrap items-center gap-4">
        {/* Points */}
        <div className="flex items-center gap-3 flex-1 min-w-[160px]">
          <div className="w-12 h-12 rounded-xl bg-blue-500/20 border border-blue-500/30 flex items-center justify-center shrink-0">
            <Trophy className="w-6 h-6 text-blue-300 dark:text-blue-300" />
          </div>
          <div>
            <p className="text-xs text-blue-400 dark:text-blue-300 font-mono uppercase tracking-wider">{language === "ar" ? "نقاط التحدي" : "Challenge Points"}</p>
            <motion.p
              key={points}
              initial={{ scale: 1.2 }}
              animate={{ scale: 1 }}
              className="text-2xl font-bold text-white"
            >
              {points.toLocaleString()}
            </motion.p>
          </div>
        </div>

        {/* Divider */}
        <div className="hidden sm:block w-px h-10 bg-blue-500/20" />

        {/* Level & Progress */}
        <div className="flex-1 min-w-[160px]">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-brand-gold" />
              <span className="text-xs text-brand-gold font-semibold">{language === "ar" ? `المستوى ${level}` : `Level ${level}`}</span>
            </div>
            <span className="text-xs text-brand-gray font-mono">{points}/{nextLevelPoints}</span>
          </div>
          <div className="h-2.5 bg-gray-800 rounded-full overflow-hidden" style={{ border: '1px solid rgba(168,85,247,0.2)' }}>
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 1.2, ease: 'easeOut', delay: 0.3 }}
              className="h-full rounded-full"
              style={{ background: 'linear-gradient(90deg, #a855f7, #f59e0b)' }}
            />
          </div>
          <p className="text-xs text-brand-gray mt-1">{language === "ar" ? `${Math.max(0, nextLevelPoints - points)} نقطة حتى المستوى ${level + 1}` : `${Math.max(0, nextLevelPoints - points)} points to Level ${level + 1}`}</p>
        </div>

        {/* Divider */}
        <div className="hidden sm:block w-px h-10 bg-blue-500/20" />

        {/* Streak */}
        <div className="flex items-center gap-3">
          <motion.div
            animate={isHighStreak ? {
              boxShadow: ['0 0 15px rgba(249,115,22,0.4)', '0 0 30px rgba(249,115,22,0.7)', '0 0 15px rgba(249,115,22,0.4)'],
              scale: [1, 1.05, 1]
            } : {}}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
            style={{
              background: isHighStreak ? 'rgba(249,115,22,0.2)' : 'rgba(100,100,100,0.1)',
              border: `1px solid ${isHighStreak ? 'rgba(249,115,22,0.5)' : 'rgba(100,100,100,0.2)'}`
            }}
          >
            <Flame className={`w-6 h-6 ${isHighStreak ? 'text-orange-400 dark:text-orange-300' : 'text-gray-500 dark:text-muted-foreground'}`} />
          </motion.div>
          <div>
            <p className="text-xs font-mono uppercase tracking-wider" style={{ color: isHighStreak ? '#fb923c' : '#6b7280' }}>
              {language === "ar" ? "المواظبة" : "Streak"}
            </p>
            <div className="flex items-end gap-1">
              <span className={`text-2xl font-bold ${isHighStreak ? 'text-orange-300 dark:text-orange-300' : 'text-gray-400 dark:text-muted-foreground'}`}>
                {streak}
              </span>
              <span className="text-xs text-brand-gray mb-1">{language === "ar" ? (streak === 1 ? 'يوم' : 'أيام') : (streak === 1 ? 'Day' : 'Days')} 🔥</span>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// Interactive Quiz Card Component
function QuizCard({
  quiz,
  onSubmitAnswer,
  isCompleted
}: {
  quiz: SecretRoomContentItem;
  onSubmitAnswer: (quizId: string, selectedLetter: string) => Promise<SecretQuizSubmitResult>;
  isCompleted: boolean;
}) {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [revealedAnswer, setRevealedAnswer] = useState<string | null>(null);

  const { language, t, dir } = useLanguage();

  const qData = quiz.content_data;
  if (!qData) return null;

  const question = qData.quiz_question || '';
  const options = qData.quiz_options || [];
  // Legacy fallback: pre-migration quizzes still carry the answer inside
  // content_data. Post-migration the answer only arrives in the RPC result.
  const correctAnswer = revealedAnswer || qData.quiz_correct_answer || '';
  const points = qData.points_rewarded || 10;

  const handleSubmit = async () => {
    if (!selectedOption || submitted || submitting) return;
    setSubmitting(true);

    // Map the chosen option text back to its letter (A->index 0, ...).
    const optionLetters = ['A', 'B', 'C', 'D'];
    const selectedIndex = options.indexOf(selectedOption);
    const selectedLetter = selectedIndex !== -1 ? optionLetters[selectedIndex] : '';
    if (!selectedLetter) {
      setSubmitting(false);
      return;
    }

    try {
      const result = await onSubmitAnswer(quiz.id, selectedLetter);
      if (!result || result.success === false) {
        toast.error(result?.error || (language === "ar" ? 'حصلت مشكلة. جرّب مرة أخرى.' : 'Something went wrong. Please try again.'));
        return;
      }
      setSubmitted(true);
      setIsCorrect(result.is_correct);
      if (result.correct_answer) setRevealedAnswer(result.correct_answer);
      if (result.is_correct) {
        toast.success(
          result.already_completed
            ? (language === "ar" ? 'الاختبار ده متسجل قبل كده — مفيش نقاط إضافية.' : 'Quiz already completed — no extra points.')
            : (language === "ar" ? `صح! لقد حصلت على +${result.points_earned} نقطة!` : `Correct! You earned +${result.points_earned} points!`)
        );
      } else {
        toast.error(language === "ar" ? 'إجابة خاطئة. جرّب تاني!' : 'Incorrect answer. Try again!');
      }
    } catch (err: any) {
      toast.error(err?.message || (language === "ar" ? 'حصلت مشكلة. جرّب مرة أخرى.' : 'Something went wrong. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetry = () => {
    setSelectedOption(null);
    setSubmitted(false);
    setIsCorrect(null);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-5 rounded-2xl border bg-gray-950/40"
      style={{
        border: isCompleted 
          ? '1px solid rgba(16,185,129,0.3)' 
          : submitted && isCorrect === false
            ? '1px solid rgba(239,68,68,0.3)'
            : '1px solid rgba(99,102,241,0.25)'
      }}
    >
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
          <Brain className="w-5 h-5 text-indigo-400 dark:text-indigo-300" />
        </div>
        <div className="flex-1">
          <h4 className="text-white font-bold text-sm">{quiz.title}</h4>
          <span className="text-brand-gold text-xs font-semibold font-mono">{language === "ar" ? `+${points} نقطة تحدي` : `+${points} Challenge Points`}</span>
        </div>
        {isCompleted && (
          <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 dark:text-emerald-300 text-xs font-medium flex items-center gap-1">
            <CheckCircle className="w-3.5 h-3.5" /> {language === "ar" ? "مكتمل" : "Completed"}
          </span>
        )}
      </div>

      <p className="text-white text-sm leading-relaxed mb-5 p-3 rounded-lg bg-white/5 dark:bg-white/[0.06] border border-white/10">
        {question}
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
        {options.map((opt, i) => {
          const letter = ['A', 'B', 'C', 'D'][i];
          const isSelected = selectedOption === opt;
          
          let optStyle = {
            background: 'rgba(255,255,255,0.02)',
            border: '1px solid rgba(255,255,255,0.05)',
            color: '#d1d5db'
          };

          if (isSelected) {
            optStyle = {
              background: 'rgba(99,102,241,0.15)',
              border: '1px solid rgba(99,102,241,0.4)',
              color: '#ffffff'
            };
          }

          if (submitted) {
            const isCorrectOpt = letter === correctAnswer || opt === correctAnswer;
            if (isCorrectOpt) {
              optStyle = {
                background: 'rgba(16,185,129,0.15)',
                border: '1px solid rgba(16,185,129,0.4)',
                color: '#34d399'
              };
            } else if (isSelected && isCorrect === false) {
              optStyle = {
                background: 'rgba(239,68,68,0.15)',
                border: '1px solid rgba(239,68,68,0.4)',
                color: '#f87171'
              };
            }
          }

          return (
            <button
              key={i}
              onClick={() => !submitted && !isCompleted && setSelectedOption(opt)}
              disabled={submitted || isCompleted}
              className="p-3.5 rounded-xl text-left text-sm transition-all hover:bg-white/5 dark:hover:bg-white/[0.06] disabled:hover:bg-transparent flex items-start gap-2"
              style={optStyle}
            >
              <span className="font-mono font-bold text-indigo-400 dark:text-indigo-300 shrink-0">{letter}.</span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>

      <div className="flex gap-2">
        {!submitted && !isCompleted && (
          <button
            onClick={handleSubmit}
            disabled={!selectedOption || submitting}
            className="w-full py-2.5 rounded-lg text-sm font-bold transition-all disabled:opacity-30 flex items-center justify-center gap-2"
            style={{ background: 'linear-gradient(135deg, #6366f1, #4f46e5)', color: 'white' }}
          >
            {submitting
              ? (language === "ar" ? 'جاري التصحيح...' : 'Checking...')
              : (language === "ar" ? "إرسال الإجابة" : "Submit Answer")}
          </button>
        )}

        {submitted && isCorrect === false && (
          <button
            onClick={handleRetry}
            className="w-full py-2.5 rounded-lg text-sm font-semibold transition-all hover:bg-white/10 dark:hover:bg-white/[0.06] flex items-center justify-center gap-2 text-indigo-300 dark:text-indigo-300 border border-indigo-500/30 bg-indigo-500/5"
          >
            {language === "ar" ? "جرّب تاني" : "Try Again"}
          </button>
        )}

        {submitted && isCorrect && (
          <div className="w-full py-2.5 text-center text-emerald-400 dark:text-emerald-300 text-sm font-bold bg-emerald-500/10 border border-emerald-500/20 rounded-lg flex items-center justify-center gap-2">
            <Award className="w-4 h-4 text-emerald-400 dark:text-emerald-300" /> {language === "ar" ? "رائع! اتضاف النقاط إلى حسابك." : "Success! Points added to your profile."}
          </div>
        )}
      </div>
    </motion.div>
  );
}

// Teacher Admin Panel containing 3 real forms
function TeacherAdminPanel({
  onClose,
  allContent,
  secretTips,
  onRefresh,
  user
}: {
  onClose: () => void;
  allContent: SecretRoomContentItem[];
  secretTips: SecretTipItem[];
  onRefresh: () => void;
  user: any;
}) {
  const { language, t, dir } = useLanguage();
  const [activeTab, setActiveTab] = useState<'tips' | 'videos' | 'quizzes'>('tips');
  const [publishing, setPublishing] = useState(false);

  // Form states
  const [tipText, setTipText] = useState('');
  const [tipGrade, setTipGrade] = useState('Grade10');

  const [videoTitle, setVideoTitle] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoGrade, setVideoGrade] = useState('Grade10');

  const [quizQuestion, setQuizQuestion] = useState('');
  const [quizOptA, setQuizOptA] = useState('');
  const [quizOptB, setQuizOptB] = useState('');
  const [quizOptC, setQuizOptC] = useState('');
  const [quizOptD, setQuizOptD] = useState('');
  const [quizCorrect, setQuizCorrect] = useState('A');
  const [quizPoints, setQuizPoints] = useState(10);
  const [quizGrade, setQuizGrade] = useState('Grade10');

  // Submit Tip
  const handleAddTip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tipText.trim()) {
      toast.error(language === "ar" ? 'اكتب نص النصيحة السرية' : 'Please enter secret tip text');
      return;
    }
    setPublishing(true);
    try {
      const { error } = await supabase
        .from('secret_tips')
        .insert({
          tip_text: tipText.trim(),
          academic_year: tipGrade,
          created_by: user?.id
        });
      if (error) throw error;
      toast.success(language === "ar" ? 'تم نشر النصيحة بنجاح!' : 'Tip published successfully!');
      setTipText('');
      onRefresh();
    } catch (err: any) {
      toast.error((language === "ar" ? 'حصلت مشكلة في نشر النصيحة: ' : 'Failed to publish tip: ') + err.message);
    } finally {
      setPublishing(false);
    }
  };

  // Submit Video
  const handleUploadVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoTitle.trim() || !videoUrl.trim()) {
      toast.error(language === "ar" ? 'اكتب عنوان الفيديو ورابطه' : 'Please fill out video title and URL');
      return;
    }
    setPublishing(true);
    try {
      // Convert YouTube URL to embed format before saving
      const processedUrl = getYouTubeEmbedUrl(videoUrl.trim());
      
      const { error } = await supabase
        .from('secret_room_content')
        .insert({
          title: videoTitle.trim(),
          content_type: 'video',
          content_url: processedUrl,
          content_data: { academic_year: videoGrade },
          created_by: user?.id
        });
      if (error) throw error;
      toast.success(language === "ar" ? 'تم نشر الدرس المصورة بنجاح!' : 'Video lecture published successfully!');
      setVideoTitle('');
      setVideoUrl('');
      onRefresh();
    } catch (err: any) {
      toast.error((language === "ar" ? 'حصلت مشكلة في نشر الفيديو: ' : 'Failed to publish video: ') + err.message);
    } finally {
      setPublishing(false);
    }
  };

  // Submit Quiz
  const handleUploadQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quizQuestion.trim() || !quizOptA.trim() || !quizOptB.trim()) {
      toast.error(language === "ar" ? 'اكتب السؤال والخيارين أ و ب' : 'Please fill out question, Option A, and Option B');
      return;
    }
    setPublishing(true);
    try {
      const options = [quizOptA.trim(), quizOptB.trim(), quizOptC.trim() || 'C', quizOptD.trim() || 'D'];
      // Admin-only SECURITY DEFINER RPC: writes the quiz row AND stores the
      // correct answer in the protected secret_room_quiz_answers table —
      // never inside client-readable content_data.
      const { data, error } = await supabase.rpc('admin_publish_secret_room_quiz', {
        p_grade: quizGrade,
        p_question: quizQuestion.trim(),
        p_options: options,
        p_correct_answer: quizCorrect,
        p_points: Number(quizPoints)
      });
      if (error) throw error;
      if (data?.success === false) throw new Error(data?.error || 'Failed to publish quiz');
      toast.success(language === "ar" ? 'تم نشر الاختبار التفاعلي بنجاح!' : 'Interactive quiz published successfully!');
      setQuizQuestion('');
      setQuizOptA('');
      setQuizOptB('');
      setQuizOptC('');
      setQuizOptD('');
      setQuizPoints(10);
      onRefresh();
    } catch (err: any) {
      toast.error((language === "ar" ? 'حصلت مشكلة في نشر الاختبار: ' : 'Failed to publish quiz: ') + err.message);
    } finally {
      setPublishing(false);
    }
  };

  const handleDeleteContent = async (id: string) => {
    if (!confirm(language === "ar" ? 'متأكد من حذف المحتوى ده؟' : 'Are you sure you want to delete this content?')) return;
    try {
      const { error } = await supabase
        .from('secret_room_content')
        .delete()
        .eq('id', id);
      if (error) throw error;
      toast.success(language === "ar" ? 'اتمسح العنصر بنجاح' : 'Item deleted successfully');
      onRefresh();
    } catch (err: any) {
      toast.error((language === "ar" ? 'حصلت مشكلة في الحذف: ' : 'Delete failed: ') + err.message);
    }
  };

  const handleDeleteTip = async (id: string) => {
    if (!confirm(language === "ar" ? 'متأكد من حذف دي النصيحة؟' : 'Are you sure you want to delete this tip?')) return;
    try {
      const { error } = await supabase
        .from('secret_tips')
        .delete()
        .eq('id', id);
      if (error) throw error;
      toast.success(language === "ar" ? 'اتمسح النصيحة بنجاح' : 'Tip deleted successfully');
      onRefresh();
    } catch (err: any) {
      toast.error((language === "ar" ? 'حصلت مشكلة في الحذف: ' : 'Delete failed: ') + err.message);
    }
  };

  return (
    <div className="p-6 rounded-2xl bg-gray-950 border border-blue-500/20 mb-6 space-y-6">
      <div className="flex items-center justify-between border-b border-gray-900 pb-4">
        <div>
          <h3 className="text-lg font-bold text-brand-gold flex items-center gap-2">
            <Shield className="w-5 h-5 text-brand-gold" /> {language === "ar" ? "لوحة تحكم المعلم" : "Teacher Control Panel"}
          </h3>
          <p className="text-brand-gray text-xs">{language === "ar" ? "انشر نصايح حصرية ودروس فيديو واختبارات لطلابك" : "Publish exclusive tips, video lectures, and quizzes to student feeds"}</p>
        </div>
        <button
          onClick={onClose}
          className="px-3 py-1.5 text-xs bg-gray-900 hover:bg-gray-800 border border-gray-800 text-white rounded-lg transition-colors"
        >
          {language === "ar" ? "الخروج من اللوحة" : "Exit Panel"}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Forms Side */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex gap-1 p-1 bg-gray-900 rounded-lg">
            <button
              onClick={() => setActiveTab('tips')}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all ${activeTab === 'tips' ? 'bg-brand-gold text-black' : 'text-gray-400 dark:text-muted-foreground hover:text-white'}`}
            >
              {language === "ar" ? "نصيحة سرية" : "Secret Tip"}
            </button>
            <button
              onClick={() => setActiveTab('videos')}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all ${activeTab === 'videos' ? 'bg-brand-gold text-black' : 'text-gray-400 dark:text-muted-foreground hover:text-white'}`}
            >
              {language === "ar" ? "درس فيديو" : "Video Lecture"}
            </button>
            <button
              onClick={() => setActiveTab('quizzes')}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all ${activeTab === 'quizzes' ? 'bg-brand-gold text-black' : 'text-gray-400 dark:text-muted-foreground hover:text-white'}`}
            >
              {language === "ar" ? "اختبار تفاعلي" : "Interactive Quiz"}
            </button>
          </div>

          <AnimatePresence mode="wait">
            {activeTab === 'tips' && (
              <motion.form
                key="tips-form"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                onSubmit={handleAddTip}
                className="space-y-3"
              >
                <div>
                  <label className="block text-xs text-zinc-300 dark:text-slate-200 mb-1">{language === "ar" ? "محتوى النصيحة السرية" : "Secret Tip Content"}</label>
                  <textarea
                    value={tipText}
                    onChange={e => setTipText(e.target.value)}
                    placeholder={language === "ar" ? "أدخل ملاحظة خاصة أو سراً من أسرار الاختبار..." : "Enter special note or exam secret..."}
                    rows={3}
                    className="w-full px-3 py-2 text-sm bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 dark:text-slate-200 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-300 dark:text-slate-200 mb-1">{language === "ar" ? "الصف المستهدف" : "Target Grade"}</label>
                  <select
                    value={tipGrade}
                    onChange={e => setTipGrade(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-zinc-800 bg-zinc-900 text-zinc-100 dark:text-slate-200 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg"
                  >
                    <option className="bg-zinc-900 text-zinc-100 dark:text-slate-200" value="Grade10">{language === "ar" ? "أولى ثانوي (Grade 10)" : "1st Secondary (Grade 10)"}</option>
                    <option className="bg-zinc-900 text-zinc-100 dark:text-slate-200" value="Grade11">{language === "ar" ? "ثانية ثانوي (Grade 11)" : "2nd Secondary (Grade 11)"}</option>
                    <option className="bg-zinc-900 text-zinc-100 dark:text-slate-200" value="Grade12">{language === "ar" ? "ثالثة ثانوي (Grade 12)" : "3rd Secondary (Grade 12)"}</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={publishing}
                  className="w-full py-2 bg-brand-gold hover:bg-brand-gold/90 text-black text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" /> {language === "ar" ? "نشر النصيحة" : "Publish Tip"}
                </button>
              </motion.form>
            )}

            {activeTab === 'videos' && (
              <motion.form
                key="videos-form"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                onSubmit={handleUploadVideo}
                className="space-y-3"
              >
                <div>
                  <label className="block text-xs text-zinc-300 dark:text-slate-200 mb-1">{language === "ar" ? "عنوان الفيديو" : "Video Title"}</label>
                  <input
                    type="text"
                    value={videoTitle}
                    onChange={e => setVideoTitle(e.target.value)}
                    placeholder={language === "ar" ? "مثال: أتقن جمل الشرط" : "e.g. Master Conditional If Clauses"}
                    className="w-full px-3 py-2 text-sm bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 dark:text-slate-200 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-300 dark:text-slate-200 mb-1">{language === "ar" ? "رابط تضمين الفيديو" : "Video Embed URL"}</label>
                  <input
                    type="text"
                    value={videoUrl}
                    onChange={e => setVideoUrl(e.target.value)}
                    placeholder="https://youtube.com/embed/..."
                    className="w-full px-3 py-2 text-sm bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 dark:text-slate-200 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-300 dark:text-slate-200 mb-1">{language === "ar" ? "الصف المستهدف" : "Target Grade"}</label>
                  <select
                    value={videoGrade}
                    onChange={e => setVideoGrade(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-zinc-800 bg-zinc-900 text-zinc-100 dark:text-slate-200 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg"
                  >
                    <option className="bg-zinc-900 text-zinc-100 dark:text-slate-200" value="Grade10">{language === "ar" ? "أولى ثانوي (Grade 10)" : "1st Secondary (Grade 10)"}</option>
                    <option className="bg-zinc-900 text-zinc-100 dark:text-slate-200" value="Grade11">{language === "ar" ? "ثانية ثانوي (Grade 11)" : "2nd Secondary (Grade 11)"}</option>
                    <option className="bg-zinc-900 text-zinc-100 dark:text-slate-200" value="Grade12">{language === "ar" ? "ثالثة ثانوي (Grade 12)" : "3rd Secondary (Grade 12)"}</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={publishing}
                  className="w-full py-2 bg-brand-gold hover:bg-brand-gold/90 text-black text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" /> {language === "ar" ? "نشر الفيديو" : "Publish Video"}
                </button>
              </motion.form>
            )}

            {activeTab === 'quizzes' && (
              <motion.form
                key="quizzes-form"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                onSubmit={handleUploadQuiz}
                className="space-y-3"
              >
                <div>
                  <label className="block text-xs text-zinc-300 dark:text-slate-200 mb-1">{language === "ar" ? "نص السؤال" : "Question Text"}</label>
                  <textarea
                    value={quizQuestion}
                    onChange={e => setQuizQuestion(e.target.value)}
                    placeholder={language === "ar" ? "أدخل سؤال الاختبار..." : "Enter quiz question..."}
                    rows={2}
                    className="w-full px-3 py-2 text-sm bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 dark:text-slate-200 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-zinc-500 dark:text-muted-foreground mb-0.5">{language === "ar" ? "الخيار A" : "Option A"}</label>
                    <input
                      type="text"
                      value={quizOptA}
                      onChange={e => setQuizOptA(e.target.value)}
                      placeholder={language === "ar" ? "اختيار الإجابة A" : "Answer choice A"}
                      className="w-full px-2 py-1 text-xs bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 dark:text-slate-200 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-zinc-500 dark:text-muted-foreground mb-0.5">{language === "ar" ? "الخيار B" : "Option B"}</label>
                    <input
                      type="text"
                      value={quizOptB}
                      onChange={e => setQuizOptB(e.target.value)}
                      placeholder={language === "ar" ? "اختيار الإجابة B" : "Answer choice B"}
                      className="w-full px-2 py-1 text-xs bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 dark:text-slate-200 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-zinc-500 dark:text-muted-foreground mb-0.5">{language === "ar" ? "الخيار C" : "Option C"}</label>
                    <input
                      type="text"
                      value={quizOptC}
                      onChange={e => setQuizOptC(e.target.value)}
                      placeholder={language === "ar" ? "اختيار الإجابة C" : "Answer choice C"}
                      className="w-full px-2 py-1 text-xs bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 dark:text-slate-200 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-zinc-500 dark:text-muted-foreground mb-0.5">{language === "ar" ? "الخيار D" : "Option D"}</label>
                    <input
                      type="text"
                      value={quizOptD}
                      onChange={e => setQuizOptD(e.target.value)}
                      placeholder={language === "ar" ? "اختيار الإجابة D" : "Answer choice D"}
                      className="w-full px-2 py-1 text-xs bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 dark:text-slate-200 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block text-xs text-zinc-300 dark:text-slate-200 mb-1">{language === "ar" ? "الإجابة الصح" : "Correct Answer"}</label>
                    <select
                      value={quizCorrect}
                      onChange={e => setQuizCorrect(e.target.value)}
                      className="w-full px-2 py-1.5 text-xs border border-zinc-800 bg-zinc-900 text-zinc-100 dark:text-slate-200 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg"
                    >
                      <option className="bg-zinc-900 text-zinc-100 dark:text-slate-200" value="A">A</option>
                      <option className="bg-zinc-900 text-zinc-100 dark:text-slate-200" value="B">B</option>
                      <option className="bg-zinc-900 text-zinc-100 dark:text-slate-200" value="C">C</option>
                      <option className="bg-zinc-900 text-zinc-100 dark:text-slate-200" value="D">D</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-300 dark:text-slate-200 mb-1">{language === "ar" ? "النقاط" : "Points"}</label>
                    <input
                      type="number"
                      value={quizPoints}
                      onChange={e => setQuizPoints(Number(e.target.value))}
                      className="w-full px-2 py-1 text-xs bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 dark:text-slate-200 placeholder-zinc-500 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-zinc-300 dark:text-slate-200 mb-1">{language === "ar" ? "الصف المستهدف" : "Target Grade"}</label>
                  <select
                    value={quizGrade}
                    onChange={e => setQuizGrade(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-zinc-800 bg-zinc-900 text-zinc-100 dark:text-slate-200 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg"
                  >
                    <option className="bg-zinc-900 text-zinc-100 dark:text-slate-200" value="Grade10">{language === "ar" ? "أولى ثانوي (Grade 10)" : "1st Secondary (Grade 10)"}</option>
                    <option className="bg-zinc-900 text-zinc-100 dark:text-slate-200" value="Grade11">{language === "ar" ? "ثانية ثانوي (Grade 11)" : "2nd Secondary (Grade 11)"}</option>
                    <option className="bg-zinc-900 text-zinc-100 dark:text-slate-200" value="Grade12">{language === "ar" ? "ثالثة ثانوي (Grade 12)" : "3rd Secondary (Grade 12)"}</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={publishing}
                  className="w-full py-2 bg-brand-gold hover:bg-brand-gold/90 text-black text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" /> {language === "ar" ? "نشر الاختبار" : "Publish Quiz"}
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>

        {/* Existing Content Manager List */}
        <div className="lg:col-span-7 space-y-4">
          <div className="p-4 rounded-xl bg-gray-900 border border-gray-800">
            <h4 className="text-sm font-bold text-white mb-3">{language === "ar" ? "مدير محتوى الغرفة السرية" : "Secret Room Content Feed Manager"}</h4>
            
            {/* Display list of published contents */}
            <div className="space-y-4 max-h-[300px] overflow-y-auto pr-1">
              
              {/* Published Tips */}
              <div>
                <h5 className="text-xs font-bold text-brand-gold border-b border-gray-800 pb-1 mb-2">{language === "ar" ? `النصائح السرية (${secretTips.length})` : `Secret Tips (${secretTips.length})`}</h5>
                {secretTips.length === 0 ? (
                  <p className="text-[10px] text-gray-500 dark:text-muted-foreground">{language === "ar" ? "مفيش نصائح سرية منشورة بعد." : "No secret tips published yet."}</p>
                ) : (
                  <div className="space-y-1.5">
                    {secretTips.map(tip => (
                      <div key={tip.id} className="flex items-center justify-between p-2 rounded bg-black/40 border border-gray-800/50 text-xs">
                        <span className="text-gray-300 dark:text-slate-200 truncate max-w-[280px]">{tip.tip_text}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[9px] px-1 bg-gray-800 text-gray-400 dark:text-muted-foreground rounded font-mono">{tip.academic_year}</span>
                          <button onClick={() => handleDeleteTip(tip.id)} className="text-red-400 dark:text-red-300 hover:text-red-300 dark:hover:text-red-300">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Published Content Lectures & Quizzes */}
              <div>
                <h5 className="text-xs font-bold text-brand-gold border-b border-gray-800 pb-1 mb-2">{language === "ar" ? `الفيديوهات والاختبارات (${allContent.length})` : `Videos & Quizzes (${allContent.length})`}</h5>
                {allContent.length === 0 ? (
                  <p className="text-[10px] text-gray-500 dark:text-muted-foreground">{language === "ar" ? "مفيش دروس فيديو أو اختبارات منشورة بعد." : "No video lectures or quizzes published yet."}</p>
                ) : (
                  <div className="space-y-1.5">
                    {allContent.map(item => {
                      const grade = item.content_data?.academic_year || 'N/A';
                      return (
                        <div key={item.id} className="flex items-center justify-between p-2 rounded bg-black/40 border border-gray-800/50 text-xs">
                          <div className="flex items-center gap-2 max-w-[280px]">
                            <span className={`px-1 py-0.5 rounded text-[8px] font-bold ${item.content_type === 'video' ? 'bg-blue-500/20 text-blue-300 dark:text-blue-300' : 'bg-indigo-500/20 text-indigo-300 dark:text-indigo-300'}`}>
                              {item.content_type.toUpperCase()}
                            </span>
                            <span className="text-gray-300 dark:text-slate-200 truncate">{item.title}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[9px] px-1 bg-gray-800 text-gray-400 dark:text-muted-foreground rounded font-mono">{grade}</span>
                            <button onClick={() => handleDeleteContent(item.id)} className="text-red-400 dark:text-red-300 hover:text-red-300 dark:hover:text-red-300">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Student Room View
export function StudentRoomView({
  gradeId,
  isAdmin,
  onClose,
  allContent,
  secretTips,
  onRefresh,
  completedQuizzes,
  onSubmitAnswer,
  studentPoints,
  studentLevel,
  studentStreak,
  user
}: {
  gradeId: string;
  isAdmin: boolean;
  onClose: () => void;
  allContent: SecretRoomContentItem[];
  secretTips: SecretTipItem[];
  onRefresh: () => void;
  completedQuizzes: string[];
  onSubmitAnswer: (quizId: string, selectedLetter: string) => Promise<SecretQuizSubmitResult>;
  studentPoints: number;
  studentLevel: number;
  studentStreak: number;
  user: any;
}) {
  const { language, t, dir } = useLanguage();
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [previewGrade, setPreviewGrade] = useState<string>(gradeId);
  const [activeTab, setActiveTab] = useState<'video' | 'quiz'>('video');
  const [activeVideoUrl, setActiveVideoUrl] = useState<string | null>(null);

  const targetGrade = isAdmin ? previewGrade : gradeId;

  // Filter content by target grade
  const filteredContent = allContent.filter(item => {
    const itemGrade = item.content_data?.academic_year;
    return itemGrade === targetGrade;
  });

  const videos = filteredContent.filter(item => item.content_type === 'video');
  const quizzes = filteredContent.filter(item => item.content_type === 'quiz');

  // Filter tips
  const filteredTips = secretTips.filter(tip => tip.academic_year === targetGrade);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      {/* Banner / Admin Controls Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gray-950 p-4 border border-gray-900 rounded-2xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-gold/15 border-2 border-brand-gold/40 flex items-center justify-center text-xl">
            🔒
          </div>
          <div>
            <h2 className="text-white font-bold text-base leading-tight">{language === "ar" ? "لوحة تحكم الغرفة السرية" : "Secret Room Dashboard"}</h2>
            <p className="text-brand-gray text-xs mt-0.5">
              {language === "ar" ? (isAdmin ? 'عرض بوابة المعلم' : `محتوى حصري لـ ${getGradeLabel(user?.user_metadata?.academic_level)}`) : (isAdmin ? 'Teacher Gate View' : `Exclusive Content for ${getGradeLabel(user?.user_metadata?.academic_level)}`)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isAdmin && (
            <>
              <button
                onClick={() => setShowAdminPanel(!showAdminPanel)}
                className="px-3.5 py-1.5 text-xs font-bold rounded-lg border transition-all bg-blue-500/10 border-blue-500/30 text-blue-300 dark:text-blue-300 hover:bg-blue-500/20"
              >
                {language === "ar" ? (showAdminPanel ? 'عرض غرفة الطالب' : 'إدارة المحتوى') : (showAdminPanel ? 'Show Student Room' : 'Manage Content')}
              </button>
              
              {!showAdminPanel && (
                <select
                  value={previewGrade}
                  onChange={e => setPreviewGrade(e.target.value)}
                  className="px-2.5 py-1.5 text-xs border border-zinc-800 bg-zinc-900 text-zinc-100 dark:text-slate-200 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg"
                >
                  <option className="bg-zinc-900 text-zinc-100 dark:text-slate-200" value="Grade10">{language === "ar" ? "معاينة الصف 10" : "Grade 10 Preview"}</option>
                  <option className="bg-zinc-900 text-zinc-100 dark:text-slate-200" value="Grade11">{language === "ar" ? "معاينة الصف 11" : "Grade 11 Preview"}</option>
                  <option className="bg-zinc-900 text-zinc-100 dark:text-slate-200" value="Grade12">{language === "ar" ? "معاينة الصف 12" : "Grade 12 Preview"}</option>
                </select>
              )}
            </>
          )}

          <button
            onClick={onClose}
            className="px-3 py-1.5 text-xs bg-gray-900 hover:bg-gray-800 text-white rounded-lg border border-gray-800 transition-colors"
          >
            {language === "ar" ? "مغادرة الغرفة" : "Leave Room"}
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {showAdminPanel && isAdmin ? (
          <motion.div
            key="admin-panel"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <TeacherAdminPanel 
              onClose={() => setShowAdminPanel(false)}
              allContent={allContent}
              secretTips={secretTips}
              onRefresh={onRefresh}
              user={user}
            />
          </motion.div>
        ) : (
          <motion.div
            key="student-view"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            {/* Gamification Header */}
            <GamificationHeader 
              points={studentPoints} 
              level={studentLevel} 
              streak={studentStreak} 
            />

            {/* Secret Tips Feed */}
            {filteredTips.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-[#130f03] to-[#0a0a0a] border border-amber-500/20"
              >
                <div className="flex items-center gap-2 mb-3">
                  <Star className="w-4 h-4 text-brand-gold fill-brand-gold" />
                  <h4 className="text-white font-bold text-sm">{language === "ar" ? "نصائح المعلم السرية" : "Teacher's Secret Tips"}</h4>
                </div>
                <ul className="space-y-2.5">
                  {filteredTips.map((tip, idx) => (
                    <li key={tip.id} className="text-sm text-brand-gray flex items-start gap-2">
                      <span className="font-mono text-brand-gold shrink-0 mt-0.5">#{idx + 1}</span>
                      <span>{tip.tip_text}</span>
                    </li>
                  ))}
                </ul>
              </motion.div>
            )}

            {/* Content Tabs Headers */}
            <div className="flex gap-4 border-b border-gray-900 pb-px">
              <button
                onClick={() => setActiveTab('video')}
                className={`pb-3 text-sm font-semibold transition-colors flex items-center gap-2 relative ${activeTab === 'video' ? 'text-brand-gold font-bold' : 'text-gray-400 dark:text-muted-foreground hover:text-white'}`}
              >
                <Video className="w-4 h-4" /> {language === "ar" ? `دروس الفيديو (${videos.length})` : `Video Lectures (${videos.length})`}
                {activeTab === 'video' && (
                  <motion.div layoutId="tab-underline" className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-gold" />
                )}
              </button>
              <button
                onClick={() => setActiveTab('quiz')}
                className={`pb-3 text-sm font-semibold transition-colors flex items-center gap-2 relative ${activeTab === 'quiz' ? 'text-brand-gold font-bold' : 'text-gray-400 dark:text-muted-foreground hover:text-white'}`}
              >
                <Brain className="w-4 h-4" /> {language === "ar" ? `اختبارات تفاعلية (${quizzes.length})` : `Interactive Quizzes (${quizzes.length})`}
                {activeTab === 'quiz' && (
                  <motion.div layoutId="tab-underline" className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-gold" />
                )}
              </button>
            </div>

            {/* Content Tabs Display */}
            <div className="min-h-[220px]">
              
              {/* Videos Grid */}
              {activeTab === 'video' && (
                videos.length === 0 ? (
                  <div className="text-center py-16 border border-dashed border-gray-800 rounded-2xl bg-card/[0.01]">
                    <Video className="w-10 h-10 text-gray-700 dark:text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm text-gray-400 dark:text-muted-foreground font-semibold">{language === "ar" ? "مفيش دروس فيديو منشورة" : "No Video Lectures Published"}</p>
                    <p className="text-xs text-gray-500 dark:text-muted-foreground mt-1">{language === "ar" ? "ارجع بعدين عشان تشوف التحديثات الحصرية من المدرّس." : "Check back later for exclusive updates from the teacher."}</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {videos.map(vid => (
                      <motion.div
                        whileHover={{ y: -3 }}
                        key={vid.id}
                        className="p-5 rounded-2xl bg-gray-950 border border-gray-900 hover:border-blue-500/30 flex flex-col justify-between"
                      >
                        <div>
                          <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mb-4">
                            <Play className="w-5 h-5 text-blue-400 dark:text-blue-300 fill-blue-400" />
                          </div>
                          <h4 className="text-white font-bold text-sm mb-2 leading-snug">{vid.title}</h4>
                          {vid.description && <p className="text-brand-gray text-xs">{vid.description}</p>}
                        </div>
                        <button
                          onClick={() => {
                            if (vid.content_url) {
                              setActiveVideoUrl(vid.content_url);
                            }
                          }}
                          className="mt-4 w-full py-2.5 bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 dark:text-blue-300 text-xs font-bold rounded-lg border border-blue-500/20 transition-all flex items-center justify-center gap-1.5"
                        >
                          <Play className="w-4 h-4" /> {language === "ar" ? "مشاهدة الدرس" : "Watch Lecture"}
                        </button>
                      </motion.div>
                    ))}
                  </div>
                )
              )}

              {/* Quizzes List */}
              {activeTab === 'quiz' && (
                quizzes.length === 0 ? (
                  <div className="text-center py-16 border border-dashed border-gray-800 rounded-2xl bg-card/[0.01]">
                    <Brain className="w-10 h-10 text-gray-700 dark:text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm text-gray-400 dark:text-muted-foreground font-semibold">{language === "ar" ? "مفيش اختبارات منشورة" : "No Quizzes Published"}</p>
                    <p className="text-xs text-gray-500 dark:text-muted-foreground mt-1">{language === "ar" ? "ارجع بعدين لتحديات اختبارات جديدة." : "Check back later for new interactive quiz challenges."}</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    {quizzes.map(quiz => {
                      const isCompleted = completedQuizzes.includes(quiz.id);
                      return (
                        <QuizCard
                          key={quiz.id}
                          quiz={quiz}
                          isCompleted={isCompleted}
                          onSubmitAnswer={onSubmitAnswer}
                        />
                      );
                    })}
                  </div>
                )
              )}

            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Video Player Modal */}
      <AnimatePresence>
        {activeVideoUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveVideoUrl(null)}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              onClick={e => e.stopPropagation()}
              className="relative w-full max-w-4xl aspect-video rounded-2xl overflow-hidden bg-black border border-gray-800"
            >
              <button
                onClick={() => setActiveVideoUrl(null)}
                className="absolute top-4 right-4 z-10 p-2 rounded-full bg-black/60 hover:bg-black text-white transition-colors border border-white/10"
              >
                <X className="w-5 h-5" />
              </button>

              <YouTubeThumbnailPlayer
                videoUrl={activeVideoUrl}
                title={language === "ar" ? "فيديو الدرس" : "Lecture Video"}
                className="w-full h-full"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
