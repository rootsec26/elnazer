import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { supabase } from '../lib/supabase';
import { validateSecretRoomAccess } from '../lib/secretRoom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Lock, Unlock, Key, Eye, EyeOff, X,
  Rocket, ShieldCheck, ArrowLeft,
  Award, FileText, CaseSensitive, Play, Headphones,
} from 'lucide-react';
import { SecretRoom3DLock } from './ui/3d/SecretRoom3DLock';
import { Logo } from './Logo';
import {
  StudentRoomView,
  getGradeId,
  getGradeLabel,
  SESSION_KEY,
  type SecretRoomContentItem,
  type SecretTipItem,
  type SecretQuizSubmitResult
} from './SecretRoomEntry';

// ─────────────────────────────────────────────
// PremiumHero — brand-new luxury Secret Room banner
// ─────────────────────────────────────────────
interface PremiumHeroProps {
  onNavigate?: (page: string) => void;
}

export function PremiumHero({ onNavigate: _onNavigate }: PremiumHeroProps) {
  const { language } = useLanguage();
  const { user, adminRole, loading: authLoading } = useAuth();
  const reduceMotion = useReducedMotion();

  const academicLevel = user?.user_metadata?.academic_level;
  const gradeId = getGradeId(academicLevel);
  const gradeLabel = getGradeLabel(academicLevel);
  const isAdmin = adminRole === 'super_admin' || adminRole === 'admin';

  const [showLockScreen, setShowLockScreen] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [showRoomContent, setShowRoomContent] = useState(false);

  const [password, setPassword] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Gamification
  const [studentPoints, setStudentPoints] = useState(0);
  const [studentLevel, setStudentLevel] = useState(1);
  const [studentStreak, setStudentStreak] = useState(0);

  // Content feeds
  const [allContent, setAllContent] = useState<SecretRoomContentItem[]>([]);
  const [secretTips, setSecretTips] = useState<SecretTipItem[]>([]);
  const [completedQuizzes, setCompletedQuizzes] = useState<string[]>([]);

  const fetchProfileStats = async () => {
    if (!user) return;
    const { data, error: err } = await supabase
      .from('profiles')
      .select('points, level, streak_days')
      .eq('id', user.id)
      .maybeSingle();
    if (!err && data) {
      setStudentPoints(data.points || 0);
      setStudentLevel(data.level || 1);
      setStudentStreak(data.streak_days || 0);
    }
  };

  // Durable completion state lives in secret_room_quiz_attempts (written only
  // by the submit_secret_room_quiz RPC). If the table/RPC isn't deployed yet
  // this returns an empty list instead of breaking the room.
  const fetchCompletedQuizzes = async () => {
    if (!user) return;
    const { data, error: err } = await supabase
      .from('secret_room_quiz_attempts')
      .select('content_id')
      .eq('student_id', user.id)
      .eq('is_correct', true);
    if (!err && data) {
      setCompletedQuizzes(data.map((r: any) => r.content_id));
    }
  };

  const fetchSecretRoomContent = async () => {
    try {
      const { data, error: err } = await supabase
        .from('secret_room_content')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false });
      if (err) throw err;
      setAllContent(data || []);
    } catch (e: any) {
      console.error('Error fetching content:', e);
    }
  };

  const fetchSecretTips = async () => {
    try {
      const { data, error: err } = await supabase
        .from('secret_tips')
        .select('*')
        .order('created_at', { ascending: false });
      if (err) throw err;
      setSecretTips(data || []);
    } catch (e: any) {
      console.error('Error fetching secret tips:', e);
    }
  };

  const handleRefreshAll = () => {
    fetchSecretRoomContent();
    fetchSecretTips();
    fetchProfileStats();
    fetchCompletedQuizzes();
  };

  useEffect(() => {
    fetchSecretRoomContent();
    fetchSecretTips();
  }, []);

  useEffect(() => {
    if (user) {
      fetchProfileStats();
      fetchCompletedQuizzes();
    }
  }, [user]);

  // Restore session unlock
  useEffect(() => {
    if (!authLoading && user) {
      const saved = sessionStorage.getItem(SESSION_KEY);
      if (saved && saved === gradeId) setIsUnlocked(true);
    }
  }, [user, authLoading, gradeId]);

  const handleCardClick = () => {
    if (!user) return;
    if (isAdmin) { setShowRoomContent(true); return; }
    if (isUnlocked) { setShowRoomContent(true); return; }
    setShowLockScreen(true);
  };

  const handleValidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradeId) {
      setError(language === "ar" ? 'اختار سنتك الدراسية من إعدادات حسابك أولاً.' : 'Please select your academic year from your profile settings first.');
      return;
    }
    if (!password.trim() || !accessCode.trim()) {
      setError(language === "ar" ? 'اكتب رمز الدخول وكلمة مرور الغرفة معاً.' : 'Please enter both the access code and room password.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const result = await validateSecretRoomAccess(gradeId, accessCode.trim(), password.trim());
      if (result.success) {
        sessionStorage.setItem(SESSION_KEY, gradeId!);
        setIsUnlocked(true);
        setShowLockScreen(false);
        setShowRoomContent(true);
      } else {
        setError(result.message || (language === "ar" ? 'رمز الدخول أو كلمة المرور غير صح.' : 'Incorrect access code or password.'));
      }
    } catch {
      setError(language === "ar" ? 'حصلت مشكلة أثناء التحقق. جرّب مرة أخرى.' : 'An error occurred during verification. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Grading + points are computed inside the submit_secret_room_quiz RPC.
  // The client only sends the quiz id and the chosen letter — never points,
  // never the correct answer, never its own user id.
  const handleSubmitQuiz = async (quizId: string, selectedLetter: string): Promise<SecretQuizSubmitResult> => {
    if (!user) throw new Error('Not authenticated');
    const { data, error } = await supabase.rpc('submit_secret_room_quiz', {
      p_content_id: quizId,
      p_selected_option: selectedLetter
    });
    if (error) throw error;
    const result = (data || { success: false, error: 'Empty response' }) as SecretQuizSubmitResult;
    if (result.success === false) {
      throw new Error(result.error || 'Quiz submission failed');
    }
    // Sync local gamification state from the authoritative server values.
    if (typeof result.points === 'number') setStudentPoints(result.points);
    if (typeof result.level === 'number') setStudentLevel(result.level);
    if (typeof result.streak_days === 'number') setStudentStreak(result.streak_days);
    if (result.is_correct && !result.already_completed) {
      setCompletedQuizzes(prev => (prev.includes(quizId) ? prev : [...prev, quizId]));
    }
    return result;
  };

  if (authLoading) return null;

  if (showRoomContent) {
    return (
      <StudentRoomView
        gradeId={isAdmin ? 'Grade12' : (gradeId || 'Grade10')}
        isAdmin={isAdmin}
        onClose={() => setShowRoomContent(false)}
        allContent={allContent}
        secretTips={secretTips}
        onRefresh={handleRefreshAll}
        completedQuizzes={completedQuizzes}
        onSubmitAnswer={handleSubmitQuiz}
        studentPoints={studentPoints}
        studentLevel={studentLevel}
        studentStreak={studentStreak}
        user={user}
      />
    );
  }

  // ── Brand-new premium vault banner ──
  const locked = !(isUnlocked || isAdmin);
  const isAr = language === 'ar';

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
        className="relative w-full px-4 sm:px-6 lg:px-12 pt-2 pb-4"
      >
        {/* ══ HERO — two columns ══ */}
        <div className="relative grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-6 items-center min-h-[460px] sm:min-h-[540px]">
          {/* RIGHT COLUMN (content) — first in DOM = right side in RTL */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: 'easeOut', delay: 0.15 }}
            className="flex flex-col items-center lg:items-start text-center lg:text-right"
          >
            {/* Logo row: brand mark + divider + Al-Nazir */}
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-100 dark:border-blue-400/25 bg-white dark:bg-[#0B1530] shadow-[0_8px_18px_rgba(37,99,235,0.15)]">
                <Logo size={34} alt="Al-Nazir" />
              </span>
              <span className="hidden sm:block h-9 w-px bg-gradient-to-b from-transparent via-blue-300 to-transparent" />
              <div className="text-right">
                <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-[#0B1F4B] dark:text-[#F1F5FF]">
                  Al-Nazir
                </h1>
                <p className="text-xs sm:text-sm font-bold text-[#2563EB] dark:text-[#60A5FA] -mt-0.5">
                  {isAr ? 'منصة تعلم متميزة' : 'Premium Learning Platform'}
                </p>
              </div>
            </div>

            {/* Big headline */}
            <h2 className="mt-5 sm:mt-6 leading-[1.15]">
              <span
                className="block text-[2.1rem] sm:text-6xl lg:text-[3.4rem] font-black tracking-tight text-[#0B1F4B] dark:text-[#F1F5FF]"
              >
                {isAr ? 'المنصة الشاملة' : 'The All-in-One'}
              </span>
              <span
                className="block text-[2.1rem] sm:text-6xl lg:text-[3.4rem] font-black tracking-tight text-[#0B1F4B] dark:text-[#F1F5FF]"
              >
                {isAr ? 'للتعليم' : 'Platform for'}{' '}
                <span className="relative inline-block text-[#2563EB] dark:text-[#60A5FA]">
                  {isAr ? 'والإبداع' : 'Learning & Creativity'}
                  <svg
                    className="absolute -bottom-2.5 left-0 w-full text-[#2563EB] dark:text-[#60A5FA]"
                    viewBox="0 0 140 14"
                    fill="none"
                    preserveAspectRatio="none"
                    aria-hidden
                  >
                    <path
                      d="M3 10 C 30 3, 70 2, 100 6 S 135 9, 137 6"
                      stroke="currentColor"
                      strokeWidth="6"
                      strokeLinecap="round"
                      opacity="0.85"
                    />
                  </svg>
                </span>
              </span>
            </h2>

            {/* Sub copy with side lines */}
            <div className="mt-5 sm:mt-6 flex flex-col items-center lg:items-start gap-1.5">
              <p className="text-sm sm:text-base font-semibold text-[#6B7A99] dark:text-[#9AA8C7]">
                {isAr ? 'تعلم .. طور مهاراتك .. وحقق أهدافك' : 'Learn .. Develop your skills .. Achieve your goals'}
              </p>
              <div className="flex items-center gap-3" dir="ltr">
                <span className="h-px w-10 sm:w-14 bg-gradient-to-r from-transparent to-blue-300 dark:to-blue-500/60" />
                <span className="text-sm sm:text-base font-extrabold text-[#0B1F4B] dark:text-[#F1F5FF]">
                  {isAr ? 'في مكان واحد' : 'in one place'}
                </span>
                <span className="h-px w-10 sm:w-14 bg-gradient-to-l from-transparent to-blue-300 dark:to-blue-500/60" />
              </div>
            </div>

            {/* Pill action bar */}
            <div className="mt-6 sm:mt-8 flex flex-wrap items-center justify-center lg:justify-start gap-y-3 rounded-full border border-slate-200/70 bg-white/80 backdrop-blur-md px-3 sm:px-4 py-2.5 shadow-[0_14px_34px_rgba(15,23,42,0.10)] dark:border-white/10 dark:bg-white/[0.06] dark:shadow-[0_14px_34px_rgba(0,0,0,0.4)]">
              {/* Start now */}
              <button
                type="button"
                onClick={() => _onNavigate?.('subjects')}
                className="group/btn flex items-center gap-2.5 rounded-full bg-gradient-to-l from-[#2563EB] to-[#1D4ED8] px-5 py-2.5 text-white shadow-[0_10px_24px_rgba(37,99,235,0.45)] transition-transform duration-300 hover:scale-[1.03] active:scale-95"
              >
                <span className="text-sm font-extrabold tracking-wide">
                  {isAr ? 'ابدأ الآن' : 'Start Now'}
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white dark:bg-[#0B1530] shadow-inner">
                  <ArrowLeft className="h-4 w-4 text-[#2563EB] dark:text-[#60A5FA] transition-transform duration-300 group-hover/btn:-translate-x-0.5" />
                </span>
              </button>

              <span className="hidden sm:block h-9 w-px bg-slate-200 mx-1 dark:bg-white/10" />

              {/* Feature 1 */}
              <div className="flex items-center gap-2.5 px-2 sm:px-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB] dark:bg-blue-500/15 dark:text-[#60A5FA]">
                  <Rocket className="h-[18px] w-[18px]" strokeWidth={2.2} />
                </span>
                <span className="text-right leading-tight">
                  <span className="block text-[13px] font-extrabold text-[#0B1F4B] dark:text-[#F1F5FF]">
                    {isAr ? 'بيئة تعليمية متطورة' : 'Advanced learning environment'}
                  </span>
                  <span className="block text-[11px] font-semibold text-[#6B7A99] dark:text-[#9AA8C7]">
                    {isAr ? 'سهلة الاستخدام' : 'Easy to use'}
                  </span>
                </span>
              </div>

              <span className="hidden sm:block h-9 w-px bg-slate-200 mx-1 dark:bg-white/10" />

              {/* Feature 2 */}
              <div className="flex items-center gap-2.5 px-2 sm:px-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB] dark:bg-blue-500/15 dark:text-[#60A5FA]">
                  <ShieldCheck className="h-[18px] w-[18px]" strokeWidth={2.2} />
                </span>
                <span className="text-right leading-tight">
                  <span className="block text-[13px] font-extrabold text-[#0B1F4B] dark:text-[#F1F5FF]">
                    {isAr ? 'محتوى حصري' : 'Exclusive content'}
                  </span>
                  <span className="block text-[11px] font-semibold text-[#6B7A99] dark:text-[#9AA8C7]">
                    {isAr ? 'أحدث التقنيات' : 'Latest technologies'}
                  </span>
                </span>
              </div>
            </div>
          </motion.div>

          {/* LEFT COLUMN (image) — second in DOM = left side in RTL */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: 'easeOut', delay: 0.3 }}
            className="relative flex justify-center lg:justify-end items-end order-first lg:order-none"
          >
            <div className="relative w-full max-w-md sm:max-w-lg lg:max-w-xl">
              {/* Soft ground shadow under the framed portrait */}
              <div
                aria-hidden
                className="pointer-events-none absolute -bottom-5 left-1/2 -translate-x-1/2 w-[68%]"
              >
                <div className="h-12 sm:h-14 rounded-[100%] bg-[radial-gradient(ellipse,rgba(30,64,175,0.32)_0%,transparent_70%)] blur-xl dark:bg-[radial-gradient(ellipse,rgba(59,130,246,0.30)_0%,transparent_70%)]" />
              </div>

              {/* Theme glow behind the portrait — sits under the frame, never over text */}
              <div
                aria-hidden
                className="pointer-events-none absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 w-[95%] aspect-square rounded-full opacity-60 dark:opacity-70 blur-3xl bg-[radial-gradient(circle,rgba(59,130,246,0.35)_0%,rgba(99,102,241,0.22)_40%,rgba(139,92,246,0.10)_65%,transparent_75%)]"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute left-1/2 top-[52%] -translate-x-1/2 w-[70%] aspect-[2/1] rounded-[100%] opacity-50 dark:opacity-60 blur-2xl bg-[radial-gradient(ellipse,rgba(37,99,235,0.28)_0%,rgba(37,99,235,0.10)_55%,transparent_75%)]"
              />

              {/* Framed teacher portrait with floating chips */}
              <div className="relative mx-auto w-[86%] sm:w-[80%] max-w-[430px]">
                {/* Gradient frame */}
                <div className="rounded-[2rem] bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-500 p-[3px] shadow-[0_24px_60px_rgba(37,99,235,0.30)] ring-1 ring-blue-300/50 dark:ring-blue-400/25 dark:shadow-[0_24px_60px_rgba(37,99,235,0.22)]">
                  <div className="relative overflow-hidden rounded-[calc(2rem-3px)] bg-[#0B1530]">
                    <img
                      src="/images/hero-teacher.webp"
                      alt={isAr ? 'صورة المدرس في منصة الناظر للتعليم' : 'Teacher portrait on Al-Nazir learning platform'}
                      width={1120}
                      height={1140}
                      loading="eager"
                      decoding="async"
                      className="block aspect-square w-full object-cover object-[50%_38%]"
                    />
                    {/* Inner vignette softens the photo edges so it blends into the card */}
                    <div
                      aria-hidden
                      className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_115%_115%_at_50%_42%,transparent_58%,rgba(2,6,23,0.38)_100%)]"
                    />
                  </div>
                </div>

                {/* Floating chips — balanced around the frame, kept off the face */}
                <motion.div
                  animate={reduceMotion ? undefined : { y: [0, -7, 0] }}
                  transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute -top-3.5 left-4 sm:left-7 flex items-center gap-1.5 rounded-full border border-blue-100 bg-white/90 px-3 py-1.5 text-[11px] font-extrabold text-blue-700 shadow-lg shadow-blue-600/15 backdrop-blur dark:border-blue-400/30 dark:bg-[#0B1530]/90 dark:text-blue-300"
                >
                  <Award className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                  A+
                </motion.div>
                <motion.div
                  animate={reduceMotion ? undefined : { y: [0, 6, 0] }}
                  transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
                  className="absolute top-[14%] -right-2 sm:-right-4 flex items-center gap-1.5 rounded-full border border-blue-100 bg-white/90 px-3 py-1.5 text-[11px] font-extrabold text-blue-700 shadow-lg shadow-blue-600/15 backdrop-blur dark:border-blue-400/30 dark:bg-[#0B1530]/90 dark:text-blue-300"
                >
                  <FileText className="h-3.5 w-3.5 text-red-500" aria-hidden="true" />
                  PDF
                </motion.div>
                <motion.div
                  animate={reduceMotion ? undefined : { y: [0, -6, 0] }}
                  transition={{ duration: 3.1, repeat: Infinity, ease: 'easeInOut', delay: 1.1 }}
                  className="absolute top-[48%] -left-2 sm:-left-4 flex items-center gap-1.5 rounded-full border border-blue-100 bg-white/90 px-3 py-1.5 text-[11px] font-extrabold text-blue-700 shadow-lg shadow-blue-600/15 backdrop-blur dark:border-blue-400/30 dark:bg-[#0B1530]/90 dark:text-blue-300"
                >
                  <CaseSensitive className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                  ABC
                </motion.div>
                <motion.div
                  animate={reduceMotion ? undefined : { y: [0, 6, 0] }}
                  transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}
                  className="absolute bottom-[34%] -right-2 sm:-right-4 flex items-center gap-1.5 rounded-full border border-blue-100 bg-white/90 px-3 py-1.5 text-[11px] font-extrabold text-blue-700 shadow-lg shadow-blue-600/15 backdrop-blur dark:border-blue-400/30 dark:bg-[#0B1530]/90 dark:text-blue-300"
                >
                  <Play className="h-3.5 w-3.5 fill-blue-600 text-blue-600 dark:fill-blue-400 dark:text-blue-400" aria-hidden="true" />
                  {isAr ? 'فيديو' : 'Video'}
                </motion.div>
                <motion.div
                  animate={reduceMotion ? undefined : { y: [0, -6, 0] }}
                  transition={{ duration: 3.9, repeat: Infinity, ease: 'easeInOut', delay: 0.9 }}
                  className="absolute -bottom-3.5 right-6 sm:right-10 flex items-center gap-1.5 rounded-full border border-blue-100 bg-white/90 px-3 py-1.5 text-[11px] font-extrabold text-blue-700 shadow-lg shadow-blue-600/15 backdrop-blur dark:border-blue-400/30 dark:bg-[#0B1530]/90 dark:text-blue-300"
                >
                  <Headphones className="h-3.5 w-3.5 text-violet-500" aria-hidden="true" />
                  {isAr ? 'صوت' : 'Audio'}
                </motion.div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Scroll cue */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1, duration: 0.8 }}
          className="mt-4 sm:mt-6 flex items-center justify-center gap-4"
        >
          <span className="h-px w-10 sm:w-16 bg-gradient-to-l from-transparent to-blue-300 dark:to-blue-500/60" />
          <span className="flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-white/70 px-3 py-1.5 shadow-sm dark:shadow-none dark:border-blue-400/25 dark:bg-white/[0.06]">
            <motion.span
              animate={{ y: [0, 4, 0], opacity: [0.9, 0.4, 0.9] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
              className="block h-4 w-2.5 rounded-full border-2 border-blue-500 dark:border-blue-400"
            >
              <motion.span
                animate={{ y: [0, 6, 0], opacity: [1, 0, 1] }}
                transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                className="mx-auto mt-0.5 block h-1 w-0.5 rounded-full bg-blue-500 dark:bg-blue-400"
              />
            </motion.span>
          </span>
          <span className="h-px w-10 sm:w-16 bg-gradient-to-r from-transparent to-blue-300 dark:to-blue-500/60" />
        </motion.div>

        {/* ══ SECRET ROOM — separate section below the hero, same blue theme ══ */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          className="mt-6 sm:mt-8 w-full max-w-4xl mx-auto"
        >
          <div
            onClick={handleCardClick}
            className="group relative cursor-pointer rounded-[24px] border border-blue-100 bg-white/75 backdrop-blur-md p-4 sm:p-5 flex items-center gap-4 sm:gap-6 shadow-[0_10px_30px_rgba(37,99,235,0.10)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(37,99,235,0.18)] hover:border-blue-200 dark:border-white/10 dark:bg-white/[0.05] dark:hover:border-blue-400/40 dark:shadow-[0_10px_30px_rgba(0,0,0,0.35)] dark:hover:shadow-[0_18px_40px_rgba(37,99,235,0.2)]"
          >
            {/* 3D lock visual */}
            <div className="shrink-0 flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-100 dark:from-blue-500/15 dark:to-indigo-500/10 dark:border-blue-400/25">
              <div className="h-16 w-16 sm:h-20 sm:w-20 drop-shadow-[0_8px_16px_rgba(37,99,235,0.25)] transition-transform duration-300 group-hover:scale-105">
                <SecretRoom3DLock isUnlocked={!locked} />
              </div>
            </div>

            {/* Texts + badge */}
            <div className="min-w-0 flex-1">
              <h3 className="text-lg sm:text-2xl font-black tracking-tight text-[#0B1F4B] dark:text-[#F1F5FF]">
                {isAr ? 'الغرفة السرية' : 'Secret Room'}
              </h3>
              <p className="mt-1 text-[11px] sm:text-xs font-medium leading-relaxed text-[#6B7A99] dark:text-[#9AA8C7]">
                {isAr
                  ? 'محتوى حصري — أدخل رمز الدخول وكلمة المرور للدخول'
                  : 'Exclusive Content — Enter access code and password to enter'}
              </p>
              <div className="mt-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-l from-[#2563EB] to-[#1D4ED8] px-4 py-1.5 text-[11px] font-extrabold tracking-wider text-white shadow-[0_6px_16px_rgba(37,99,235,0.35)]">
                  <Lock className="h-3 w-3" />
                  {isAr ? (locked ? 'مقفلة' : 'مفتوحة') : locked ? 'LOCKED' : 'UNLOCKED'}
                </span>
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>

      {/* ── LOCK SCREEN MODAL ── */}
      <AnimatePresence>
        {showLockScreen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] flex items-center justify-center p-4"
            style={{ background: 'rgba(10,8,2,0.82)', backdropFilter: 'blur(10px)' }}
            onClick={() => setShowLockScreen(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 24 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 24 }}
              transition={{ type: 'spring', stiffness: 300, damping: 26 }}
              onClick={e => e.stopPropagation()}
              className="relative w-full max-w-md overflow-hidden rounded-[1.75rem] border border-amber-400/30 bg-gradient-to-b from-[#1c1507] via-[#12100a] to-[#0c0a05] shadow-[0_0_80px_rgba(245,158,11,0.18)]"
            >
              {/* Top glow strip */}
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/60 to-transparent" />

              {/* Close */}
              <button
                onClick={() => setShowLockScreen(false)}
                className="absolute right-4 top-4 z-10 rounded-full border border-white/10 bg-white/5 dark:bg-white/[0.06] p-1.5 text-amber-200/70 dark:text-amber-300/70 transition-colors hover:bg-white/10 dark:hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="p-7">
                <div className="mb-6 text-center">
                  <motion.div
                    animate={{ boxShadow: ['0 0 24px rgba(245,158,11,0.3)', '0 0 46px rgba(245,158,11,0.6)', '0 0 24px rgba(245,158,11,0.3)'] }}
                    transition={{ duration: 2.2, repeat: Infinity }}
                    className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-3xl border-2 border-amber-400/50 bg-gradient-to-br from-amber-400/20 to-amber-500/5"
                  >
                    <Lock className="h-9 w-9 text-amber-300 dark:text-amber-300" />
                  </motion.div>
                  <h2 className="mb-1 text-2xl font-black tracking-tight text-amber-50 dark:text-amber-300">{language === "ar" ? "الغرفة السرية" : "Secret Room"}</h2>
                  <p className="text-sm text-amber-200/60 dark:text-amber-300/60">
                    {gradeId ? (language === "ar" ? `مخصصة لـ ${gradeLabel}` : `Gated for ${gradeLabel}`) : (language === "ar" ? 'اختار سنتك الدراسية أولاً' : 'Please select your academic year first')}
                  </p>
                </div>

                {gradeId ? (
                  <form onSubmit={handleValidate} className="space-y-4">
                    <div>
                      <label className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-amber-200/70 dark:text-amber-300/70">
                        {language === "ar" ? "رمز الدخول الشخصي" : "Personal Access Code"}
                      </label>
                      <div className="relative">
                        <Key className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-amber-200/40 dark:text-amber-300/40" />
                        <input
                          type="text"
                          placeholder="SR-XX-XXXXXXXX"
                          value={accessCode}
                          onChange={e => { setAccessCode(e.target.value.toUpperCase()); setError(''); }}
                          className="w-full rounded-xl border border-white/10 bg-white/5 dark:bg-white/[0.06] py-3 pl-10 pr-4 font-mono text-sm text-amber-50 dark:text-amber-300 placeholder-amber-200/30 backdrop-blur-sm transition-colors focus:border-amber-400/60 focus:outline-none focus:ring-1 focus:ring-amber-400/40"
                          autoComplete="off" spellCheck={false}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-amber-200/70 dark:text-amber-300/70">
                        {language === "ar" ? "كلمة مرور الغرفة" : "Room Password"}
                      </label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-amber-200/40 dark:text-amber-300/40" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          placeholder={language === "ar" ? "أدخل كلمة المرور" : "Enter password"}
                          value={password}
                          onChange={e => { setPassword(e.target.value); setError(''); }}
                          className="w-full rounded-xl border border-white/10 bg-white/5 dark:bg-white/[0.06] py-3 pl-10 pr-10 text-sm text-amber-50 dark:text-amber-300 placeholder-amber-200/30 backdrop-blur-sm transition-colors focus:border-amber-400/60 focus:outline-none focus:ring-1 focus:ring-amber-400/40"
                        />
                        <button type="button" onClick={() => setShowPassword(v => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-amber-200/50 dark:text-amber-300/50 transition-colors hover:text-amber-100 dark:hover:text-amber-300">
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    <AnimatePresence>
                      {error && (
                        <motion.div initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                          className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-center text-sm text-red-400 dark:text-red-300">
                          {error}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <motion.button
                      type="submit" disabled={loading} whileTap={{ scale: 0.97 }}
                      className="flex w-full items-center justify-center gap-2 rounded-xl py-3 font-bold text-black transition-all disabled:opacity-50"
                      style={{ background: 'linear-gradient(135deg,#fbbf24,#d97706)' }}
                    >
                      {loading ? (
                        <>
                          <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                            className="h-5 w-5 rounded-full border-2 border-black/30 border-t-black" />
                          {language === "ar" ? "بن التحقق..." : "Verifying..."}
                        </>
                      ) : (
                        <><Unlock className="h-5 w-5" /> {language === "ar" ? "افتح الغرفة السرية" : "Unlock Secret Room"}</>
                      )}
                    </motion.button>

                    <p className="text-center text-xs text-amber-200/50 dark:text-amber-300/50">
                      {language === "ar" ? "لا تملك رمزاً؟" : "Don't have a code?"}{' '}
                      <span className="cursor-pointer font-semibold text-amber-400 dark:text-amber-300 hover:underline">
                        {language === "ar" ? "كلم معلمك للحصول على رمز الدخول" : "Contact your teacher to get your access code"}
                      </span>
                    </p>
                  </form>
                ) : (
                  <div className="space-y-4 text-center">
                    <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4">
                      <p className="text-sm text-red-400 dark:text-red-300">{language === "ar" ? "اختار سنتك الدراسية في إعدادات حسابك أولاً" : "Please select your academic year in your profile settings first"}</p>
                    </div>
                    <button onClick={() => setShowLockScreen(false)}
                      className="w-full rounded-xl bg-white/10 dark:bg-white/[0.06] py-3 text-white transition-colors hover:bg-white/15 dark:hover:bg-white/[0.06]">
                      {language === "ar" ? "اقفل" : "Close"}
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
