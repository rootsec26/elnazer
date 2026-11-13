import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { supabase } from '../lib/supabase';
import { validateSecretRoomAccess } from '../lib/secretRoom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Lock, Unlock, Key, Eye, EyeOff, X
} from 'lucide-react';
import { SecretRoom3DLock } from './ui/3d/SecretRoom3DLock';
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
  const { language, t, dir } = useLanguage();
  const { user, adminRole, loading: authLoading } = useAuth();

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

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
        className="w-full max-w-7xl mx-auto my-8 px-4 flex flex-col lg:flex-row items-center justify-between gap-8"
      >
        {/* LEFT: Branding header + Secret Room Gold Card (golden glassmorphism) */}
        <div className="w-full lg:w-[42%] flex flex-col gap-4 flex-shrink-0">
          {/* TOP BRANDING / SECTION HEADER ABOVE SECRET ROOM */}
          <div className="w-full space-y-1 relative">
            {/* Ambient background glow behind text */}
            <div className="absolute -top-6 left-0 w-48 h-20 bg-amber-300/20 rounded-full blur-3xl pointer-events-none" />

            <div className="flex items-center gap-3">
              {/* English Main Title */}
              <h1 className="text-4xl md:text-5xl font-black tracking-tight bg-gradient-to-r from-amber-600 via-yellow-500 to-amber-700 bg-clip-text text-transparent drop-shadow-sm font-sans">
                Al-Nazir
              </h1>

              {/* Elegant Arabic Tag Badge */}
              <span className="text-xl md:text-2xl font-bold text-amber-900/60 dark:text-amber-300/60 dark:text-amber-200/60 font-serif border-r-2 border-amber-300/60 dark:border-amber-500/60 pr-3 mr-2">
                الناظر
              </span>
            </div>

            <p className="text-xs font-semibold text-amber-900/60 dark:text-amber-300/60 dark:text-amber-200/60 tracking-wider uppercase">
              {language === "ar" ? "منصة تعلم متميزة" : "Premium Learning Platform"}
            </p>
          </div>

          <div
            onClick={handleCardClick}
            className="relative group rounded-3xl p-[2px] bg-gradient-to-r from-amber-300/80 via-yellow-200/60 to-amber-400/80 shadow-[0_10px_30px_rgba(251,191,36,0.18)] cursor-pointer"
          >
          {/* INNER CARD WITH GLASSMORPHISM & LIGHT SHINE */}
          <div className="w-full h-full bg-gradient-to-br from-amber-100/90 via-amber-50/80 to-yellow-100/90 dark:from-amber-950/50 dark:via-[#2b2013]/80 dark:to-amber-950/40 backdrop-blur-md rounded-[22px] p-6 md:p-8 flex items-center gap-5 relative overflow-hidden min-h-[230px] dark:border dark:border-amber-500/20">
            {/* Background Decorative Gloss/Shine */}
            <div className="absolute -top-12 -left-12 w-32 h-32 bg-card/40 dark:bg-white/10 rounded-full blur-2xl pointer-events-none" />
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 dark:via-white/10 to-transparent opacity-60 pointer-events-none" />

            {/* 1. Golden 3D Lock Visual */}
            <div className="w-1/3 flex-shrink-0 flex justify-center items-center relative z-10">
              <div className="relative h-24 w-24 sm:h-28 sm:w-28 drop-shadow-[0_8px_16px_rgba(180,83,9,0.25)] transition-transform duration-300 group-hover:scale-105">
                <SecretRoom3DLock isUnlocked={!locked} />
              </div>
            </div>

            {/* 2. Text & Locked Badge */}
            <div className="w-2/3 space-y-2.5 relative z-10">
              <h2 className="text-2xl md:text-3xl font-black text-amber-950 dark:text-amber-300 dark:text-amber-100 tracking-tight leading-none">
                {language === "ar" ? "الغرفة السرية" : "Secret Room"}
              </h2>

              <p className="text-xs font-medium text-amber-900/80 dark:text-amber-300/80 dark:text-amber-200/80 leading-relaxed">
                {language === "ar" ? "محتوى حصري — أدخل رمز الدخول وكلمة المرور للدخول" : "Exclusive Content — Enter access code and password to enter"}
              </p>

              {/* Golden Badge Button */}
              <div className="pt-1">
                <button
                  type="button"
                  className="bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 hover:from-amber-500 hover:to-amber-600 text-amber-950 dark:text-amber-300 font-extrabold px-4 py-2 rounded-xl text-xs shadow-md shadow-amber-500/20 border border-amber-300/80 dark:border-amber-500/80 flex items-center gap-1.5 transition-all active:scale-95"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span className="tracking-wider uppercase text-[11px]">
                    {language === "ar" ? (locked ? "مقفلة" : "مفتوحة") : (locked ? 'LOCKED' : 'UNLOCKED')}
                  </span>
                </button>
              </div>
            </div>
            </div>
          </div>
        </div>

        {/* RIGHT: Pure Image — light mode blends into the page, dark mode
            gets a warm "photo print" mat so it doesn't turn into a dark ghost
            (mix-blend-multiply fades it) or a white box (normal blend). */}
        <div className="w-full lg:w-[55%] flex justify-center lg:justify-end items-center bg-transparent border-none p-0 shadow-none">
          <img
            src="/ChatGPT Image Aug 1, 2026, 10_07_44 PM.png"
            alt={language === "ar" ? "لابتوب مستر محمد عبد النبي" : "Mr. Mohamed Abdelnaby Laptop Showcase"}
            className="w-full max-w-2xl h-auto max-h-[280px] sm:max-h-[450px] object-contain mix-blend-multiply dark:mix-blend-normal dark:bg-[#f5efe4] dark:p-3 sm:dark:p-5 dark:rounded-[28px] dark:shadow-[0_20px_60px_rgba(0,0,0,0.5)] dark:ring-1 dark:ring-amber-500/20 bg-transparent border-none outline-none shadow-none"
          />
        </div>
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
                className="absolute right-4 top-4 z-10 rounded-full border border-white/10 bg-white/5 p-1.5 text-amber-200/70 dark:text-amber-300/70 transition-colors hover:bg-white/10 hover:text-white"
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
                          className="w-full rounded-xl border border-white/10 bg-white/5 py-3 pl-10 pr-4 font-mono text-sm text-amber-50 dark:text-amber-300 placeholder-amber-200/30 backdrop-blur-sm transition-colors focus:border-amber-400/60 focus:outline-none focus:ring-1 focus:ring-amber-400/40"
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
                          className="w-full rounded-xl border border-white/10 bg-white/5 py-3 pl-10 pr-10 text-sm text-amber-50 dark:text-amber-300 placeholder-amber-200/30 backdrop-blur-sm transition-colors focus:border-amber-400/60 focus:outline-none focus:ring-1 focus:ring-amber-400/40"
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
                      className="w-full rounded-xl bg-white/10 py-3 text-white transition-colors hover:bg-white/15">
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
