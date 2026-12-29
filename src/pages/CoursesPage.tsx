import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from '@/lib/motion';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from "../contexts/LanguageContext";
import { normalizeAcademicLevel } from '../constants/academic';
import {
  isCourseDiscountActive,
  effectiveCoursePrice,
  courseDiscountPercent,
  formatPrice,
} from '../lib/coursePricing';
import { SmartSearch } from '../components/SmartSearch';
import {
  fadeUp,
  staggerContainer,
  popIn,
  floatLoop,
} from '../lib/animations';

interface Course {
  id: string;
  title: string;
  description: string;
  price: number;
  course_image?: string | null;
  academic_level?: string | null;
  is_published: boolean;
  created_at: string;
  instructor_name?: string;
  average_rating?: number;
  total_students?: number;
  lessons_count?: number;
  is_enrolled?: boolean;
  discount_price?: number | null;
  discount_label?: string | null;
  discount_ends_at?: string | null;
}

const GRADIENT_POOL = [
  'from-blue-900 to-indigo-900',
  'from-slate-900 to-blue-950',
  'from-blue-950 to-slate-900',
  'from-indigo-900 to-blue-950',
  'from-violet-900 to-blue-950',
];

function SkeletonCard() {
  return (
    <div className="bg-card rounded-3xl border border-border shadow-sm dark:shadow-none overflow-hidden animate-pulse">
      <div className="h-44 bg-slate-200 dark:bg-white/10" />
      <div className="p-6 space-y-4">
        <div className="h-4 bg-slate-200 dark:bg-white/10 rounded-full w-1/3" />
        <div className="h-5 bg-slate-200 dark:bg-white/10 rounded-full w-3/4" />
        <div className="space-y-2">
          <div className="h-3 bg-muted rounded-full w-full" />
          <div className="h-3 bg-muted rounded-full w-2/3" />
        </div>
        <div className="flex justify-between pt-3 border-t border-slate-100 dark:border-border">
          <div className="h-3 bg-muted rounded-full w-1/4" />
          <div className="h-3 bg-muted rounded-full w-1/4" />
          <div className="h-3 bg-muted rounded-full w-1/4" />
        </div>
        <div className="h-10 bg-slate-200 dark:bg-white/10 rounded-2xl w-full" />
      </div>
    </div>
  );
}

function SkeletonPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      <div className="w-full rounded-3xl bg-gradient-to-r from-[#0d0722] via-[#150a35] to-[#200c4d] min-h-[260px] md:min-h-[300px] animate-pulse relative overflow-hidden border border-blue-900/20">
        <div className="w-full grid grid-cols-1 md:grid-cols-12 gap-4 items-center p-6 md:p-10 relative z-10">
          <div className="md:col-span-7 lg:col-span-8 space-y-3.5">
            <div className="h-5 bg-white/10 dark:bg-white/[0.06] rounded-full w-48" />
            <div className="h-8 bg-white/10 dark:bg-white/[0.06] rounded-full w-80" />
            <div className="h-3 bg-white/10 dark:bg-white/[0.06] rounded-full w-64" />
          </div>
          <div className="md:col-span-5 lg:col-span-4 flex justify-end">
            <div className="w-full max-w-[280px] md:max-w-none h-[200px] md:h-[250px] rounded-2xl bg-white/5 dark:bg-white/[0.06]" />
          </div>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-card p-6 rounded-3xl border border-slate-100 dark:border-border shadow-sm dark:shadow-none animate-pulse flex items-center justify-between">
            <div className="space-y-2">
              <div className="h-3 bg-slate-200 dark:bg-white/10 rounded-full w-28" />
              <div className="h-7 bg-slate-200 dark:bg-white/10 rounded-full w-32" />
            </div>
            <div className="w-12 h-12 bg-muted rounded-2xl" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1, 2, 3].map((i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    </div>
  );
}

export default function CoursesPage() {
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const { t, language } = useLanguage();
  const ar = language === "ar";
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [totalStudents, setTotalStudents] = useState(0);
  const [welcomeToast, setWelcomeToast] = useState<string | null>(null);

  useEffect(() => {
    if (!welcomeToast) return;
    const timer = setTimeout(() => setWelcomeToast(null), 4000);
    return () => clearTimeout(timer);
  }, [welcomeToast]);

  useEffect(() => {
    let cancelled = false;

    const fetchAll = async () => {
      try {
        setLoading(true);

        let query = supabase.from('courses').select('*');

        if (!isAdmin) {
          query = query.eq('is_published', true);

          const rawLevel = user?.user_metadata?.academic_level;
          const normalizedLevel = normalizeAcademicLevel(rawLevel);
          if (normalizedLevel) {
            query = query.or(
              `academic_level.eq.${normalizedLevel},academic_level.is.null`
            );
          }
        }

        const { data: coursesData, error: coursesError } = await query.order(
          'created_at',
          { ascending: false }
        );

        if (coursesError) throw coursesError;

        let enrolledCourseIds: string[] = [];
        if (user) {
          const { data: subData } = await supabase
            .from('enrollments')
            .select('course_id')
            .eq('student_id', user.id)
            .eq('status', 'active');

          if (subData) {
            enrolledCourseIds = subData.map(
              (s: { course_id: string }) => s.course_id
            );
          }
        }

        const { data: studentCount } = await supabase.rpc(
          'get_public_student_count'
        );

        if (!cancelled) {
          setTotalStudents(Number(studentCount) || 0);

          const formatted: Course[] = (coursesData || []).map(
            (c: Record<string, unknown>) => {
              const priceNumber =
                typeof c.price === 'number'
                  ? c.price
                  : typeof c.price === 'string'
                    ? Number(c.price)
                    : 0;
              return {
                id: c.id as string,
                title: (c.title as string) || t("courses.untitled"),
                description:
                  (c.description as string) || t("courses.noDescription"),
                price: Number.isFinite(priceNumber) ? priceNumber : 0,
                course_image: (c.course_image as string) || null,
                academic_level: (c.academic_level as string) || null,
                is_published: (c.is_published as boolean) ?? false,
                created_at: (c.created_at as string) || '',
                instructor_name:
                  (c.instructor_name as string) || t("courses.instructor"),
                average_rating: (c.average_rating as number) || 0,
                total_students: (c.total_students as number) || 0,
                lessons_count: (c.lessons_count as number) || 0,
                is_enrolled: enrolledCourseIds.includes(c.id as string),
                discount_price:
                  c.discount_price == null ? null : Number(c.discount_price),
                discount_label: (c.discount_label as string) || null,
                discount_ends_at: (c.discount_ends_at as string) || null,
              };
            }
          );

          setCourses(formatted);
        }
      } catch (err) {
        console.error('Error fetching courses:', err);
        if (!cancelled) setCourses([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchAll();

    return () => {
      cancelled = true;
    };
  }, [user, isAdmin]);

  const filteredCourses = courses.filter((course) => {
    const matchesSearch =
      !searchQuery ||
      course.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      course.description?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch;
  });

  const publishedCount = courses.filter((c) => c.is_published).length;
  const totalLessons = courses.reduce(
    (sum, c) => sum + (c.lessons_count || 0),
    0
  );

  if (loading) return <SkeletonPage />;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8 relative">
      {/* Welcome Toast */}
      {welcomeToast && (
        <div className="fixed top-6 right-6 z-50 animate-in slide-in-from-top-4 fade-in duration-300">
          <div className="bg-emerald-600 text-white px-6 py-4 rounded-2xl shadow-2xl dark:shadow-none flex items-center gap-3 max-w-sm">
            <span className="text-2xl">✅</span>
            <div>
              <p className="font-bold text-sm">{t("courses.welcomeTitle")}</p>
              <p className="text-emerald-100 dark:text-emerald-300 text-xs">{welcomeToast}</p>
            </div>
            <button
              onClick={() => setWelcomeToast(null)}
              className="ml-2 text-emerald-200 dark:text-emerald-300 hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Hero Banner Component */}
      <motion.div
        initial={{ opacity: 0, y: 28 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="w-full rounded-3xl bg-gradient-to-r from-[#0d0722] via-[#150a35] to-[#200c4d] overflow-hidden shadow-xl dark:shadow-none border border-blue-900/20 relative min-h-[260px] md:min-h-[300px] flex items-center"
      >
        <div className="w-full grid grid-cols-1 md:grid-cols-12 gap-4 items-center p-6 md:p-10 relative z-10">
          {/* Left Column: Content */}
          <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
            className="md:col-span-7 lg:col-span-7 space-y-3.5 text-left"
          >
            <motion.div
              variants={fadeUp}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 dark:text-amber-300 font-bold text-[10px] md:text-xs uppercase tracking-wider"
            >
              ✦ {t("courses.badge")}
            </motion.div>
            <motion.h1
              variants={fadeUp}
              className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white tracking-tight leading-snug"
            >
              {t("courses.heading1")} <br className="hidden sm:block" />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-200 dark:from-blue-500/15 via-pink-200 to-amber-200">
                {t("courses.headingHighlight")} 🎓
              </span>
            </motion.h1>
            <motion.p
              variants={fadeUp}
              className="text-blue-200/80 dark:text-blue-300/80 text-xs md:text-sm font-medium leading-relaxed max-w-xl"
            >
              {t("courses.desc")}
            </motion.p>
          </motion.div>

          {/* Right Column: Instructor Frame with Animated Rotating Green Light Border */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.25, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="md:col-span-5 lg:col-span-5 flex justify-center md:justify-end items-center relative"
          >
            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={floatLoop(5)}
              className="relative p-[3px] rounded-2xl overflow-hidden shadow-[0_0_25px_rgba(34,197,94,0.35)] group"
            >
              <div className="absolute inset-[-100%] bg-[conic-gradient(from_0deg,#22c55e,#10b981,transparent_40%,transparent_60%,#22c55e)] animate-[spin_4s_linear_infinite]" />
              <div className="relative w-full max-w-[320px] sm:max-w-[360px] md:max-w-none h-[270px] sm:h-[300px] md:h-[330px] rounded-[14px] overflow-hidden bg-[#0d0722] z-10">
                <img
                  src="/courses.ai.mido.png"
                  alt="Mohamed Abdelnabi"
                  className="w-full h-full object-cover object-[center_top] scale-[1.08]"
                />
                <div className="absolute inset-0 bg-radial from-emerald-500/20 via-transparent to-transparent pointer-events-none animate-[pulse_3s_ease-in-out_infinite]" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0d0722]/50 via-transparent to-transparent pointer-events-none" />
              </div>
            </motion.div>
          </motion.div>
        </div>

        {/* Background Glow Accents */}
        <div className="absolute -top-24 -left-24 w-72 h-72 bg-blue-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-72 h-72 bg-indigo-600/20 rounded-full blur-3xl pointer-events-none" />
      </motion.div>

      {/* Stats Dashboard */}
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-40px" }}
        className="grid grid-cols-1 md:grid-cols-3 gap-4"
      >
        <motion.div
          variants={popIn}
          whileHover={{ y: -6 }}
          className="bg-card p-6 rounded-3xl border border-slate-100 dark:border-border shadow-sm dark:shadow-none flex items-center justify-between"
        >
          <div>
            <p className="text-xs font-bold text-slate-400 dark:text-muted-foreground uppercase tracking-wider">
              {t("courses.availableCourses")}
            </p>
            <h3 className="text-2xl font-black text-slate-900 dark:text-foreground mt-1">
              {publishedCount || courses.length} {t("courses.bundles")}
            </h3>
          </div>
          <div className="w-12 h-12 bg-blue-50 dark:bg-blue-500/10 rounded-2xl flex items-center justify-center text-blue-600 dark:text-blue-400 font-bold text-xl">
            📚
          </div>
        </motion.div>

        <motion.div
          variants={popIn}
          whileHover={{ y: -6 }}
          className="bg-card p-6 rounded-3xl border border-slate-100 dark:border-border shadow-sm dark:shadow-none flex items-center justify-between"
        >
          <div>
            <p className="text-xs font-bold text-slate-400 dark:text-muted-foreground uppercase tracking-wider">
              {t("courses.activeEnrollments")}
            </p>
            <h3 className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
              {totalStudents.toLocaleString()} {t("courses.students")}
            </h3>
          </div>
          <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-500/10 rounded-2xl flex items-center justify-center text-emerald-600 dark:text-emerald-400 font-bold text-xl">
            👥
          </div>
        </motion.div>

        <motion.div
          variants={popIn}
          whileHover={{ y: -6 }}
          className="bg-card p-6 rounded-3xl border border-slate-100 dark:border-border shadow-sm dark:shadow-none flex items-center justify-between"
        >
          <div>
            <p className="text-xs font-bold text-slate-400 dark:text-muted-foreground uppercase tracking-wider">
              {t("courses.totalLessons")}
            </p>
            <h3 className="text-2xl font-black text-amber-500 dark:text-amber-400 mt-1">
              {totalLessons} {t("courses.lessons")}
            </h3>
          </div>
          <div className="w-12 h-12 bg-amber-50 dark:bg-amber-500/10 rounded-2xl flex items-center justify-center text-amber-500 dark:text-amber-400 font-bold text-xl">
            📖
          </div>
        </motion.div>
      </motion.div>

      {/* Smart Search Bar — filters the grid below AND shows instant cross-platform results */}
      <SmartSearch
        value={searchQuery}
        onChange={setSearchQuery}
        placeholder={t("courses.searchPlaceholder")}
      />

      {/* Course Grid */}
      {filteredCourses.length === 0 ? (
        <div className="bg-card rounded-3xl p-12 text-center border border-border shadow-sm dark:shadow-none space-y-4">
          <div className="w-16 h-16 bg-muted text-slate-400 dark:text-muted-foreground rounded-full flex items-center justify-center mx-auto text-3xl">
            🎓
          </div>
          <h3 className="text-xl font-extrabold text-slate-800 dark:text-foreground">
            {t("courses.noCourses")}
          </h3>
          <p className="text-muted-foreground text-sm max-w-md mx-auto">
            {searchQuery
              ? t("courses.noCoursesSearch")
              : t("courses.noCoursesSoon")}
          </p>
        </div>
      ) : (
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-40px" }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {filteredCourses.map((course, idx) => {
            const gradient =
              GRADIENT_POOL[idx % GRADIENT_POOL.length];
            const discountActive = isCourseDiscountActive(course);
            const finalPrice = effectiveCoursePrice(course);
            const discountPct = courseDiscountPercent(course);
            return (
              <motion.div
                key={course.id}
                variants={fadeUp}
                whileHover={{ y: -10, transition: { type: "spring", stiffness: 280, damping: 20 } }}
                onClick={() => navigate(`/courses/${course.id}`)}
                className="bg-card rounded-3xl border border-border shadow-sm dark:shadow-none hover:shadow-xl dark:hover:shadow-none transition-shadow duration-300 overflow-hidden flex flex-col group cursor-pointer"
              >
                {course.course_image ? (
                  <div className="h-44 overflow-hidden">
                    <img
                      src={course.course_image}
                      alt={course.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                ) : (
                  <div
                    className={`h-44 bg-gradient-to-br ${gradient} p-6 relative flex flex-col justify-between text-white`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="bg-white/20 dark:bg-white/[0.06] backdrop-blur-md text-white text-[11px] font-bold px-3 py-1 rounded-full border border-white/20">
                        {course.academic_level || t("courses.allLevels")}
                      </span>
                      <span
                        className={`text-[11px] font-black px-3 py-1 rounded-full shadow-sm ${
                          course.price === 0 || discountActive
                            ? 'bg-emerald-400/90 text-emerald-950 dark:text-emerald-300'
                            : 'bg-amber-400/90 text-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {course.price === 0
                          ? '✦ ' + t("courses.free")
                          : discountActive
                            ? `${formatPrice(finalPrice)} EGP${discountPct ? ` (-${discountPct}%)` : ''}`
                            : `${formatPrice(course.price)} EGP`}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-lg font-black leading-snug line-clamp-1 group-hover:text-amber-300 dark:group-hover:text-amber-300 transition-colors">
                        {course.title}
                      </h3>
                    </div>
                  </div>
                )}

                <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      {course.price === 0 ? (
                        <span
                          className="text-[11px] font-black px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30"
                        >
                          {t("courses.free")}
                        </span>
                      ) : discountActive ? (
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-slate-400 dark:text-slate-500 line-through">
                              {formatPrice(course.price)} EGP
                            </span>
                            <span className="text-[11px] font-black px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30">
                              {formatPrice(finalPrice)} EGP
                            </span>
                            {discountPct != null && discountPct > 0 && (
                              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-500/30">
                                -{discountPct}%
                              </span>
                            )}
                          </div>
                          {(course.discount_label || course.discount_ends_at) && (
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                              {course.discount_label && (
                                <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                                  {course.discount_label}
                                </span>
                              )}
                              {course.discount_ends_at && (
                                <span className="text-[11px] text-muted-foreground">
                                  {t("courses.offerEndsAt")}{' '}
                                  {new Date(course.discount_ends_at).toLocaleDateString(
                                    ar ? 'ar-EG' : 'en-GB',
                                    { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }
                                  )}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span
                          className="text-[11px] font-black px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/30"
                        >
                          {formatPrice(course.price)} EGP
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-foreground line-clamp-2 leading-snug group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                      {course.title}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-2 line-clamp-2 leading-relaxed">
                      {course.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between text-xs font-bold text-muted-foreground pt-3 border-t border-slate-100 dark:border-border">
                    <span className="flex items-center gap-1">
                      📖 {course.lessons_count || 0} {t("courses.lessons")}
                    </span>
                    <span className="flex items-center gap-1">
                      🎓 {course.academic_level || t("courses.allLevels")}
                    </span>
                    <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
                      ⭐ {course.average_rating || '—'}
                    </span>
                  </div>

                  {course.is_enrolled ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setWelcomeToast(t("courses.welcomeBody"));
                        setTimeout(() => navigate(`/courses/${course.id}`), 800);
                      }}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-3.5 rounded-2xl shadow transition-all flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.02]"
                    >
                      <span>{t("courses.continueLearning")}</span>
                      <span>➔</span>
                    </button>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/courses/${course.id}`);
                      }}
                      className="w-full bg-[#0F172A] hover:bg-black text-white font-bold text-xs py-3.5 rounded-2xl shadow transition-all flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.02]"
                    >
                      <span>{t("courses.viewDetails")}</span>
                      <span>➔</span>
                    </button>
                  )}
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      )}
    </div>
  );
}
