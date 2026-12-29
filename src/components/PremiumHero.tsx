import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { validateSecretRoomAccess } from '../lib/secretRoom';
import { motion, AnimatePresence, useReducedMotion } from '@/lib/motion';
import {
  Lock, Unlock, Key, Eye, EyeOff, X,
  Rocket, ShieldCheck, ArrowLeft,
  Award, FileText, CaseSensitive, Play, Headphones,
} from 'lucide-react';
import { SecretRoom3DLock } from './ui/3d/SecretRoom3DLock';

/** Scoped styles for the hero brand lockup — only targets .elnazer-hero-* classes. */
const HERO_BRAND_CSS = `
.elnazer-hero-brand{display:flex;align-items:center;gap:14px;min-width:0}
.elnazer-hero-icon{
  flex:none;width:110px;height:110px;border-radius:24px;overflow:hidden;
  background:#000;
  box-shadow:0 0 0 1px rgba(52,211,153,.45),0 0 26px rgba(16,185,129,.35),0 14px 34px rgba(0,0,0,.35);
}
.elnazer-hero-icon img{display:block;width:100%;height:100%;object-fit:contain}
.elnazer-hero-text{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-width:0}
.elnazer-hero-name{
  position:relative;display:inline-block;white-space:nowrap;
  font-family:'Lalezar','Reem Kufi',cursive;font-size:64px;font-weight:400;line-height:1.15;
  padding:6px 4px 8px;margin:-6px -4px -8px;
  background-image:linear-gradient(115deg,#6ee7b7 0%,#34d399 40%,#a7f3d0 55%,#34d399 70%,#6ee7b7 100%);
  -webkit-background-clip:text;background-clip:text;color:transparent;
  filter:drop-shadow(0 2px 12px rgba(52,211,153,.35));
}
.elnazer-hero-name::after{
  content:attr(data-text);position:absolute;inset:0;pointer-events:none;
  background-image:linear-gradient(105deg,transparent 42%,rgba(255,255,255,.55) 50%,transparent 58%);
  background-size:220% 100%;background-position:110% 0;
  -webkit-background-clip:text;background-clip:text;color:transparent;
  animation:elnazer-hero-shine 4s ease-in-out infinite;
}
@keyframes elnazer-hero-shine{
  0%{background-position:110% 0}
  35%,100%{background-position:-10% 0}
}
.elnazer-hero-divider{
  display:block;height:1px;width:3rem;border-radius:1px;margin-top:3px;
  background:linear-gradient(90deg,transparent,#34d399 30%,#a7f3d0 70%,transparent);
}
.elnazer-hero-tagline{
  font-family:'Reem Kufi',sans-serif;font-weight:600;font-size:22px;line-height:1.3;
  color:#d1fae5;white-space:nowrap;padding-top:3px;
}
@media (max-width:767px){
  .elnazer-hero-brand{gap:10px}
  .elnazer-hero-icon{width:72px;height:72px;border-radius:20px}
  .elnazer-hero-name{font-size:40px}
  .elnazer-hero-divider{width:2.25rem}
  .elnazer-hero-tagline{font-size:15px}
}
@media (prefers-reduced-motion:reduce){.elnazer-hero-name::after{animation:none}}
`;
import {
  getGradeId,
  getGradeLabel,
  SESSION_KEY,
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
  const navigate = useNavigate();

  const academicLevel = user?.user_metadata?.academic_level;
  const gradeId = getGradeId(academicLevel);
  const gradeLabel = getGradeLabel(academicLevel);
  const isAdmin = adminRole === 'super_admin' || adminRole === 'admin';

  const [showLockScreen, setShowLockScreen] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);

  const [password, setPassword] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Restore session unlock
  useEffect(() => {
    if (!authLoading && user) {
      const saved = sessionStorage.getItem(SESSION_KEY);
      if (saved && saved === gradeId) setIsUnlocked(true);
    }
  }, [user, authLoading, gradeId]);

  const handleCardClick = () => {
    if (!user) return;
    if (isAdmin || isUnlocked) {
      navigate('/secret-room/enter');
      return;
    }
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
        navigate('/secret-room/enter');
      } else {
        setError(result.message || (language === "ar" ? 'رمز الدخول أو كلمة المرور غير صح.' : 'Incorrect access code or password.'));
      }
    } catch {
      setError(language === "ar" ? 'حصلت مشكلة أثناء التحقق. جرّب مرة أخرى.' : 'An error occurred during verification. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) return null;

  // ── Brand-new premium vault banner ──
  const locked = !(isUnlocked || isAdmin);
  const isAr = language === 'ar';

  return (
    <>
      <style>{HERO_BRAND_CSS}</style>
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
        className="relative w-full px-3 sm:px-6 lg:px-12 pt-2 pb-4"
      >
        {/* ══ HERO — full-width cinematic image with overlaid content ══ */}
        <div className="relative flex min-h-[70svh] w-full flex-col overflow-hidden rounded-[28px] border border-border bg-ink-navy shadow-[0_24px_60px_rgba(15,23,42,0.14)] sm:min-h-[76svh] lg:h-[90vh] lg:min-h-[640px] dark:shadow-[0_24px_60px_rgba(0,0,0,0.5)]">
          {/* Hero image — 16:9 cover, face kept clear via object-position */}
          <img
            src="/images/confident-scholar-modern-study.webp"
            alt={isAr ? 'أستاذ ميدو في مكتبة حديثة' : 'Mr. Mido in a modern study'}
            loading="eager"
            decoding="async"
            className="absolute inset-0 hidden h-full w-full object-cover object-[center_30%] sm:block"
          />

          {/* Mobile-only photo block — face fully visible, no text over it */}
          <img
            src="/images/confident-scholar-modern-study.webp"
            alt={isAr ? 'أستاذ ميدو في مكتبة حديثة' : 'Mr. Mido in a modern study'}
            loading="eager"
            decoding="async"
            className="relative block h-[320px] w-full object-cover object-[center_top] sm:hidden"
          />
          <div className="absolute inset-x-0 top-[288px] h-32 bg-gradient-to-b from-transparent to-ink-navy sm:hidden" aria-hidden="true" />

          {/* Readability gradients — dark on the text side (start edge) + bottom fade */}
          <div className="hero-edge-fade absolute inset-0 hidden sm:block" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink-navy/60 via-transparent to-transparent" />

          {/* Floating chips — kept off the center of the frame */}
          <motion.div
            animate={reduceMotion ? undefined : { y: [0, -7, 0] }}
            transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute end-[4%] top-[6%] flex items-center gap-1.5 rounded-full border border-primary/25 bg-white/90 px-2.5 py-1 text-[10px] font-extrabold sm:px-3 sm:py-1.5 sm:text-[11px] text-primary shadow-lg shadow-primary/20 backdrop-blur dark:bg-ink-navy/90"
          >
            <Award className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-amber-500" aria-hidden="true" />
            A+
          </motion.div>
          <motion.div
            animate={reduceMotion ? undefined : { y: [0, 6, 0] }}
            transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
            className="absolute end-[16%] top-[5%] hidden items-center gap-1.5 rounded-full border border-primary/25 bg-white/90 px-2.5 py-1 text-[10px] font-extrabold sm:px-3 sm:py-1.5 sm:text-[11px] text-primary shadow-lg shadow-primary/20 backdrop-blur sm:flex dark:bg-ink-navy/90"
          >
            <FileText className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-red-500" aria-hidden="true" />
            PDF
          </motion.div>
          <motion.div
            animate={reduceMotion ? undefined : { y: [0, -6, 0] }}
            transition={{ duration: 3.1, repeat: Infinity, ease: 'easeInOut', delay: 1.1 }}
            className="absolute end-[6%] top-[42%] hidden items-center gap-1.5 rounded-full border border-primary/25 bg-white/90 px-2.5 py-1 text-[10px] font-extrabold sm:px-3 sm:py-1.5 sm:text-[11px] text-primary shadow-lg shadow-primary/20 backdrop-blur sm:flex dark:bg-ink-navy/90"
          >
            <CaseSensitive className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-emerald-500" aria-hidden="true" />
            ABC
          </motion.div>
          <motion.div
            animate={reduceMotion ? undefined : { y: [0, 6, 0] }}
            transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}
            className="absolute end-[4%] top-[270px] flex items-center gap-1.5 sm:top-auto sm:end-[33%] sm:bottom-[7%] rounded-full border border-primary/25 bg-white/90 px-2.5 py-1 text-[10px] font-extrabold sm:px-3 sm:py-1.5 sm:text-[11px] text-primary shadow-lg shadow-primary/20 backdrop-blur dark:bg-ink-navy/90"
          >
            <Play className="h-3 w-3 sm:h-3.5 sm:w-3.5 fill-primary text-primary" aria-hidden="true" />
            {isAr ? 'فيديو' : 'Video'}
          </motion.div>
          <motion.div
            animate={reduceMotion ? undefined : { y: [0, -6, 0] }}
            transition={{ duration: 3.9, repeat: Infinity, ease: 'easeInOut', delay: 0.9 }}
            className="absolute end-[5%] bottom-[25%] hidden items-center gap-1.5 sm:flex rounded-full border border-primary/25 bg-white/90 px-2.5 py-1 text-[10px] font-extrabold sm:px-3 sm:py-1.5 sm:text-[11px] text-primary shadow-lg shadow-primary/20 backdrop-blur dark:bg-ink-navy/90"
          >
            <Headphones className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-violet-500" aria-hidden="true" />
            {isAr ? 'صوت' : 'Audio'}
          </motion.div>

          {/* Content column — anchored to the start edge over the image */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: 'easeOut', delay: 0.15 }}
            className="relative z-10 flex w-full flex-1 flex-col justify-center px-4 pb-8 pt-1 sm:px-8 sm:py-8 lg:absolute lg:inset-y-0 lg:start-0 lg:w-[58%] lg:px-14 lg:py-0"
          >
            <div className="flex w-full flex-col items-center text-center lg:items-start lg:text-start">
              {/* Brand lockup: emblem + wordmark */}
              <div className="elnazer-hero-brand">
                <span className="elnazer-hero-icon">
                  <img src="/logo.png" alt="Al-Nazir" draggable={false} />
                </span>
                <div className="elnazer-hero-text">
                  <span className="elnazer-hero-name" data-text={isAr ? 'الناظر' : 'Al-Nazir'}>
                    {isAr ? 'الناظر' : 'Al-Nazir'}
                  </span>
                  <span className="elnazer-hero-divider" aria-hidden="true" />
                  <span className="elnazer-hero-tagline">
                    {isAr ? 'منصة الإنجليزي' : 'English Platform'}
                  </span>
                </div>
              </div>

              {/* Big headline */}
              <h2 className="mt-6 leading-[1.15] sm:mt-8">
                <span className="block text-[clamp(1.7rem,8.5vw,2.1rem)] font-black tracking-tight text-white sm:text-5xl md:text-6xl lg:text-[3.4rem]">
                  {isAr ? 'المنصة الشاملة' : 'The All-in-One'}
                </span>
                <span className="block text-[clamp(1.7rem,8.5vw,2.1rem)] font-black tracking-tight text-white sm:text-5xl md:text-6xl lg:text-[3.4rem]">
                  {isAr ? 'للتعليم' : 'Platform for'}{' '}
                  <span className="relative inline-block text-[#60A5FA]">
                    {isAr ? 'والإبداع' : 'Learning & Creativity'}
                    <svg
                      className="absolute -bottom-2.5 left-0 w-full text-[#60A5FA]"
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
              <div className="mt-5 flex flex-col items-center gap-1.5 sm:mt-6 lg:items-start">
                <p className="text-sm font-semibold text-white/80 sm:text-base">
                  {isAr ? 'تعلم .. طور مهاراتك .. وحقق أهدافك' : 'Learn .. Develop your skills .. Achieve your goals'}
                </p>
                <div className="flex items-center gap-3" dir="ltr">
                  <span className="h-px w-10 bg-gradient-to-r from-transparent to-[#60A5FA]/60 sm:w-14" />
                  <span className="text-sm font-extrabold text-white sm:text-base">
                    {isAr ? 'في مكان واحد' : 'in one place'}
                  </span>
                  <span className="h-px w-10 bg-gradient-to-l from-transparent to-[#60A5FA]/60 sm:w-14" />
                </div>
              </div>

              {/* Pill action bar */}
              <div className="mt-6 grid grid-cols-2 gap-2 rounded-[24px] border border-white/25 bg-white/10 px-3 py-3 shadow-[0_14px_34px_rgba(0,0,0,0.25)] backdrop-blur-md sm:mt-8 sm:flex sm:flex-row sm:flex-wrap sm:items-center sm:justify-center sm:gap-y-3 sm:rounded-full sm:px-4 dark:border-white/10 dark:bg-white/[0.06] dark:shadow-[0_14px_34px_rgba(0,0,0,0.4)] lg:justify-start">
                {/* Start now */}
                <button
                  type="button"
                  onClick={() => _onNavigate?.('subjects')}
                  className="group/btn col-span-2 flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-full bg-gradient-to-l from-[#2563EB] to-[#1D4ED8] px-5 py-2.5 text-white shadow-[0_10px_24px_rgba(37,99,235,0.45)] transition-transform duration-300 hover:scale-[1.03] active:scale-95 sm:w-auto"
                >
                  <span className="text-sm font-extrabold tracking-wide">
                    {isAr ? 'ابدأ الآن' : 'Start Now'}
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-inner dark:bg-ink-navy">
                    <ArrowLeft className="h-4 w-4 text-[#2563EB] transition-transform duration-300 group-hover/btn:-translate-x-0.5 dark:text-[#60A5FA]" />
                  </span>
                </button>

                <span className="mx-1 hidden h-9 w-px bg-white/20 sm:block dark:bg-white/10" />

                {/* Feature 1 */}
                <div className="flex items-center justify-center gap-2 px-1 sm:justify-start sm:gap-2.5 sm:px-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/20 text-[#93C5FD] sm:h-9 sm:w-9 sm:rounded-xl">
                    <Rocket className="h-4 w-4 sm:h-[18px] sm:w-[18px]" strokeWidth={2.2} />
                  </span>
                  <span className="text-end leading-tight">
                    <span className="block text-[11px] font-extrabold text-white sm:text-[13px]">
                      {isAr ? 'بيئة تعليمية متطورة' : 'Advanced learning environment'}
                    </span>
                    <span className="block text-[10px] font-semibold text-white/65 sm:text-[11px]">
                      {isAr ? 'سهلة الاستخدام' : 'Easy to use'}
                    </span>
                  </span>
                </div>

                <span className="mx-1 hidden h-9 w-px bg-white/20 sm:block dark:bg-white/10" />

                {/* Feature 2 */}
                <div className="flex items-center justify-center gap-2 px-1 sm:justify-start sm:gap-2.5 sm:px-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/20 text-[#93C5FD] sm:h-9 sm:w-9 sm:rounded-xl">
                    <ShieldCheck className="h-4 w-4 sm:h-[18px] sm:w-[18px]" strokeWidth={2.2} />
                  </span>
                  <span className="text-end leading-tight">
                    <span className="block text-[11px] font-extrabold text-white sm:text-[13px]">
                      {isAr ? 'محتوى حصري' : 'Exclusive content'}
                    </span>
                    <span className="block text-[10px] font-semibold text-white/65 sm:text-[11px]">
                      {isAr ? 'أحدث التقنيات' : 'Latest technologies'}
                    </span>
                  </span>
                </div>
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
          <span className="h-px w-10 sm:w-16 bg-gradient-to-l from-transparent to-[#60A5FA]/60" />
          <span className="flex items-center gap-1.5 rounded-full border border-border bg-canvas-glass/70 px-3 py-1.5 shadow-sm">
            <motion.span
              animate={{ y: [0, 4, 0], opacity: [0.9, 0.4, 0.9] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
              className="block h-4 w-2.5 rounded-full border-2 border-primary"
            >
              <motion.span
                animate={{ y: [0, 6, 0], opacity: [1, 0, 1] }}
                transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                className="mx-auto mt-0.5 block h-1 w-0.5 rounded-full bg-primary"
              />
            </motion.span>
          </span>
          <span className="h-px w-10 sm:w-16 bg-gradient-to-r from-transparent to-[#60A5FA]/60" />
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
            className="group relative cursor-pointer rounded-[24px] border border-border bg-canvas-glass/75 backdrop-blur-md p-4 sm:p-5 flex items-center gap-4 sm:gap-6 shadow-[0_10px_30px_rgba(37,99,235,0.10)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(37,99,235,0.18)] hover:border-primary/40 dark:bg-canvas-glass/50 dark:shadow-[0_10px_30px_rgba(0,0,0,0.35)] dark:hover:shadow-[0_18px_40px_rgba(37,99,235,0.2)]"
          >
            {/* 3D lock visual */}
            <div className="shrink-0 flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-2xl bg-primary-soft border border-primary/20 dark:bg-primary/10 dark:border-primary/25">
              <div className="h-16 w-16 sm:h-20 sm:w-20 drop-shadow-[0_8px_16px_rgba(37,99,235,0.25)] transition-transform duration-300 group-hover:scale-105">
                <SecretRoom3DLock isUnlocked={!locked} />
              </div>
            </div>

            {/* Texts + badge */}
            <div className="min-w-0 flex-1">
              <h3 className="text-lg sm:text-2xl font-black tracking-tight text-foreground">
                {isAr ? 'الغرفة السرية' : 'Secret Room'}
              </h3>
              <p className="mt-1 text-[11px] sm:text-xs font-medium leading-relaxed text-muted-foreground">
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
