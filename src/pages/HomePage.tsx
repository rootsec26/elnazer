import { useEffect, useState } from "react";
import {
  FileText,
  Calendar,
  BookOpen,
  Star,
  GraduationCap,
  Video,
  ClipboardCheck,
  Play,
  BarChart3,
  ArrowRight,
  Trophy,
  Headphones,
  ShieldAlert,
} from "lucide-react";
import { motion } from "@/lib/motion";
import { Paper3DGlass } from "../components/ui/3d/Level3DGlassIcons";
import { AnimatedCounter } from "../components/ui/AnimatedCounter";
import {
  fadeUp,
  staggerContainer,
  popIn,
  floatLoop,
  driftLoop,
} from "../lib/animations";
import { supabase, anonSupabase } from "../lib/supabase";
import { useSummaries } from "../hooks/useSummaries";
import { useSubjects } from "../hooks/useSubjects";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { useAnalytics } from "../hooks/useAnalytics";
import { EditSummaryModal } from "../components/EditSummaryModal";
import { PremiumHero } from "../components/PremiumHero";
import { FeatureCards } from "../components/FeatureCards";
import { SummaryWithRatings } from "../types/database";
import { normalizeAcademicLevel } from "../constants/academic";
import { ChooseLevelSection } from "../components/home/ChooseLevelSection";
import { HeroBackdrop } from "../components/home/HeroBackdrop";
import { CatchphraseSection } from "../components/home/CatchphraseSection";
import { HomeAppDownloadBanner } from "../components/HomeAppDownloadBanner";
import { EiffelSection } from "../components/eiffel/EiffelSection";
import { TeacherBookingBanner } from "../components/TeacherBookingBanner";
import { CommunityCard } from "../components/home/CommunityCard";
import { ModeratorRequestCard } from "../components/home/ModeratorRequestCard";
import { SmartSearch } from "../components/SmartSearch";
import { useBanRestriction } from "../components/BanAllowlistGuard";

interface HomePageProps {
  onNavigate: (page: string, id?: string) => void;
}

/* Ambient floating gradient blobs drifting slowly behind the whole page */
function FloatingBlobs() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      <motion.div
        className="absolute -top-24 -left-24 h-96 w-96 rounded-full bg-blue-300/20 blur-3xl dark:bg-blue-500/10"
        animate={{ y: [0, 60, 0], x: [0, 30, 0], scale: [1, 1.15, 1] }}
        transition={floatLoop(11)}
      />
      <motion.div
        className="absolute top-1/3 -right-32 h-[28rem] w-[28rem] rounded-full bg-amber-200/25 dark:bg-blue-500/10 blur-3xl"
        animate={{ y: [0, -70, 0], x: [0, -40, 0], scale: [1, 1.1, 1] }}
        transition={floatLoop(13, 1.5)}
      />
      <motion.div
        className="absolute bottom-[-6rem] left-1/4 h-80 w-80 rounded-full bg-emerald-200/20 dark:bg-emerald-500/10 blur-3xl"
        animate={{ y: [0, -50, 0], x: [0, 45, 0] }}
        transition={floatLoop(10, 3)}
      />
      <motion.div
        className="absolute top-2/3 right-1/4 h-64 w-64 rounded-full bg-blue-200/15 dark:bg-blue-500/10 blur-3xl"
        animate={{ rotate: 360 }}
        transition={driftLoop(24)}
      />
    </div>
  );
}

function HomePage({ onNavigate }: HomePageProps) {
  const { language, t } = useLanguage();
  const { user, isAdmin, loading: authLoading } = useAuth();
  const { isBanned } = useBanRestriction();
  const restrictedHome = !!user && isBanned;
  const { summaries, editSummary, loading: summariesLoading } = useSummaries();
  const { subjects, loading: subjectsLoading } = useSubjects();
  const { trackSummaryClick } = useAnalytics();
  const [displaySummaries, setDisplaySummaries] = useState<SummaryWithRatings[]>([]);
  const [editingSummary, setEditingSummary] = useState<SummaryWithRatings | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);

  // Live platform statistics from Supabase
  const [liveStats, setLiveStats] = useState({
    students: 0,
    videos: 0,
    materials: 0,
    quizzes: 0,
    loading: true,
  });

  const formatStat = (val: number, loading: boolean) => {
    if (loading) return "--";
    if (val === 0) return "0";
    if (val >= 1000) return `${(val / 1000).toFixed(1)}K+`;
    return `${val}`;
  };

  const counterFormat = (val: number) => {
    if (val >= 1000) return `${(val / 1000).toFixed(1)}K+`;
    return `${val}`;
  };

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;

    const fetchStats = async () => {
      try {
        const promises: any[] = [
          // profiles is no longer publicly readable — use the narrow RPC.
          anonSupabase.rpc("get_public_student_count"),
          anonSupabase.from("summaries").select("id", { count: "exact", head: true }),
          anonSupabase.from("quizzes").select("id", { count: "exact", head: true }),
        ];
        if (user) {
          promises.push(
            supabase.from("unit_videos").select("id", { count: "exact", head: true })
          );
        }
        const [studentsRes, summariesRes, quizzesRes, videosRes] =
          await Promise.all(promises);
        if (cancelled) return;

        // If the counter RPC is unavailable (e.g. migration 95a not yet
        // applied), keep the previous value instead of showing a wrong 0.
        const studentsCount = studentsRes.error
          ? null
          : Math.max(0, (studentsRes.data ?? 0) - 1);
        const videos = videosRes?.count ?? 0;
        const materials = summariesRes.count ?? 0;
        const quizzes = quizzesRes.count ?? 0;

        setLiveStats((prev) => ({
          students: studentsCount ?? prev.students,
          videos,
          materials,
          quizzes,
          loading: false,
        }));
      } catch (err) {
        console.error("Failed to fetch platform stats:", err);
        if (!cancelled) setLiveStats((prev) => ({ ...prev, loading: false }));
      }
    };
    fetchStats();

    return () => {
      cancelled = true;
    };
  }, [user, authLoading]);

  useEffect(() => {
    // Filter summaries by approval status AND subject visibility
    const visibleSubjectNames = subjects
      .filter((s) => s.show_on_home)
      .map((s) => s.name);

    const approvedSummaries = summaries.filter(
      (s) => s.status === "approved" && visibleSubjectNames.includes(s.subject)
    );
    setDisplaySummaries(approvedSummaries);
  }, [summaries, subjects]);

  const handleEditSummary = (summary: SummaryWithRatings) => {
    setEditingSummary(summary);
    setShowEditModal(true);
  };

  const handleSaveSummary = async (id: string, updates: any) => {
    await editSummary(id, updates);
    setShowEditModal(false);
    setEditingSummary(null);
  };

  const getUserLevelId = () => {
    const normalized = normalizeAcademicLevel(user?.user_metadata?.academic_level);
    const system = user?.user_metadata?.academic_system || "general";
    if (normalized === "1st Secondary") return system === "azhari" ? "azhari-1" : system === "preparatory" ? "preparatory-1" : "1";
    if (normalized === "2nd Secondary") return system === "azhari" ? "azhari-2" : system === "preparatory" ? "preparatory-2" : system === "baccalaureate" ? "baccalaureate-2" : "2";
    if (normalized === "3rd Secondary") return system === "azhari" ? "azhari-3" : system === "preparatory" ? "preparatory-3" : "3";
    return null;
  };

  const handleSupportClick = () => {
    const footerElement = document.getElementById("footer") || document.getElementById("contact");
    if (footerElement) {
      footerElement.scrollIntoView({ behavior: "smooth" });
    } else {
      window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
    }
  };

  const handleAboutFeatureClick = (cardId: string) => {
    const levelId = getUserLevelId();

    switch (cardId) {
      case "videos":
        if (levelId) {
          onNavigate("level", levelId);
        } else {
          onNavigate("courses");
        }
        break;
      case "materials":
        onNavigate("subjects");
        break;
      case "quizzes":
        onNavigate("quizzes");
        break;
      case "progress":
        if (user) {
          onNavigate("profile");
        } else {
          onNavigate("login");
        }
        break;
      case "support":
        handleSupportClick();
        break;
      default:
        break;
    }
  };

  const aboutFeatureCards = [
    {
      id: "videos",
      icon: Play,
      count: formatStat(liveStats.videos, liveStats.loading),
      label: t("home.featureVideo"),
      iconBox: "bg-gradient-to-br from-blue-500 to-blue-700 shadow-lg dark:shadow-none shadow-blue-500/30",
      countColor: "text-blue-600 dark:text-blue-400",
      buttonBg: "bg-blue-600 shadow-md dark:shadow-none shadow-blue-600/30",
    },
    {
      id: "materials",
      icon: FileText,
      count: formatStat(liveStats.materials, liveStats.loading),
      label: t("home.featureResources"),
      iconBox: "bg-gradient-to-br from-blue-500 to-blue-700 shadow-lg dark:shadow-none shadow-blue-500/30",
      countColor: "text-blue-600 dark:text-blue-400",
      buttonBg: "bg-blue-600 shadow-md dark:shadow-none shadow-blue-600/30",
    },
    {
      id: "quizzes",
      icon: ClipboardCheck,
      count: formatStat(liveStats.quizzes, liveStats.loading),
      label: t("home.featureQuizzes"),
      iconBox: "bg-gradient-to-br from-emerald-500 to-emerald-700 shadow-lg dark:shadow-none shadow-emerald-500/30",
      countColor: "text-emerald-600 dark:text-emerald-400",
      buttonBg: "bg-emerald-600 shadow-md dark:shadow-none shadow-emerald-600/30",
    },
  ];

  const aboutSupportCards = [
    {
      id: "progress",
      icon: BarChart3,
      title: t("home.progressTitle"),
      subtitle: t("home.progressDesc"),
      iconBox: "bg-gradient-to-br from-orange-500 to-orange-700 shadow-lg dark:shadow-none shadow-orange-500/30",
      buttonBg: "bg-orange-600 shadow-md dark:shadow-none shadow-orange-600/30",
    },
    {
      id: "support",
      icon: Headphones,
      title: t("home.supportTitle"),
      subtitle: t("home.supportDesc"),
      iconBox: "bg-gradient-to-br from-blue-500 to-blue-700 shadow-lg dark:shadow-none shadow-blue-500/30",
      buttonBg: "bg-blue-600 shadow-md dark:shadow-none shadow-blue-600/30",
    },
  ];

  const bannerStats = [
    {
      icon: GraduationCap,
      value: formatStat(liveStats.students, liveStats.loading),
      rawValue: liveStats.students,
      label: t("home.statStudents"),
      subtitle: t("home.statStudentsSub"),
      iconBg: "bg-gradient-to-br from-blue-500 to-blue-700 shadow-[0_0_20px_rgba(59,130,246,0.5)]",
    },
    {
      icon: Play,
      value: formatStat(liveStats.videos, liveStats.loading),
      rawValue: liveStats.videos,
      label: t("home.statVideos"),
      subtitle: t("home.statVideosSub"),
      iconBg: "bg-gradient-to-br from-emerald-500 to-emerald-700 shadow-[0_0_20px_rgba(16,185,129,0.5)]",
    },
    {
      icon: FileText,
      value: formatStat(liveStats.materials, liveStats.loading),
      rawValue: liveStats.materials,
      label: t("home.statMaterials"),
      subtitle: t("home.statMaterialsSub"),
      iconBg: "bg-gradient-to-br from-blue-500 to-blue-700 shadow-[0_0_20px_rgba(168,85,247,0.5)]",
    },
    {
      icon: Trophy,
      value: formatStat(liveStats.quizzes, liveStats.loading),
      rawValue: liveStats.quizzes,
      label: t("home.statInteractive"),
      subtitle: t("home.statInteractiveSub"),
      iconBg: "bg-gradient-to-br from-amber-500 to-amber-700 shadow-[0_0_20px_rgba(245,158,11,0.5)]",
    },
  ];

  return (
    <div className="space-y-8 bg-[#FAF8F5] dark:bg-[#090d16]">
        <FloatingBlobs />

        {/* ── BAN RESTRICTION BANNER ── */}
        {restrictedHome && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-3 dark:border-red-500/30 dark:bg-red-500/10">
            <div className="flex items-center gap-3 text-center sm:text-start">
              <div className="w-11 h-11 rounded-xl bg-red-100 flex items-center justify-center shrink-0 dark:bg-red-500/20">
                <ShieldAlert className="w-6 h-6 text-red-600 dark:text-red-400" />
              </div>
              <div>
                <p className="font-bold text-red-900 dark:text-red-300">
                  {language === "ar" ? "حسابك مقيّد" : "Your account is restricted"}
                </p>
                <p className="text-sm text-red-700 dark:text-red-400">
                  {language === "ar"
                    ? "تم تقييد وصولك إلى محتوى المنصة. تقدر مراجعة سبب الحظر وإرسال تماسك."
                    : "Your access to platform content has been restricted. You can review the ban reason and submit an appeal."}
                </p>
              </div>
            </div>
            <button
              onClick={() => onNavigate("banned")}
              className="shrink-0 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold transition-colors"
            >
              {language === "ar" ? "عرض صفحة الحظر" : "View ban details"}
            </button>
          </div>
        )}

        {/* All interactive sections disabled for restricted accounts */}
        <div className={restrictedHome ? "space-y-8 pointer-events-none opacity-60 select-none" : "space-y-8"}>

        {/* ── APP DOWNLOAD BANNER ── */}
        <HomeAppDownloadBanner />

        {/* ── 3+4. HERO: feature cards + banner on the new blue theme ── */}
        <section className="relative overflow-hidden rounded-[32px] border border-blue-100/70 bg-gradient-to-b from-[#F5F8FF] to-white shadow-[0_20px_60px_rgba(37,99,235,0.08)] dark:border-white/10 dark:from-[#131c2e] dark:to-[#090d16] dark:shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
          <HeroBackdrop />
          <FeatureCards />
          <PremiumHero onNavigate={onNavigate} />
        </section>

        {/* ── Interactive 3D journey tower — lazy-loaded on scroll ── */}
        <EiffelSection />

        {/* ── Smart Search — lessons, subjects, teachers, topics ── */}
        <SmartSearch className="max-w-3xl mx-auto w-full" />

        {/* ── Catchphrase section — Mr. Mido's famous line ── */}
        <CatchphraseSection />

        {/* ── Teacher booking banner — Biology/Arabic content is coming soon ── */}
        <TeacherBookingBanner onNavigate={onNavigate} />

        {/* ── Community & groups card — official Al-Nazir group chat ── */}
        <CommunityCard onNavigate={onNavigate} />

        {/* ── Student moderator upgrade request — students only ── */}
        <ModeratorRequestCard />

        {/* ── 5. BOTTOM SECTION ("ABOUT AL-NAZIR PLATFORM") ── */}
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-60px" }}
          className="bg-[#FAF9F6] p-6 md:p-10 rounded-[36px] border border-amber-100/60 shadow-xl dark:shadow-none relative overflow-hidden mt-8 dark:bg-white/[0.04] dark:border-white/10"
        >
          {/* Two-Column Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start w-full">
            {/* ── LEFT COLUMN: TEXT + MR. MIDO CARD ── */}
            <motion.div variants={fadeUp} className="lg:col-span-5">
              {/* Top Badge */}
              <span className="bg-amber-100/80 border border-amber-300/60 text-amber-900 text-xs font-bold px-3 py-1 rounded-full inline-flex items-center gap-1.5 mb-4 dark:bg-amber-500/10 dark:border-amber-500/40 dark:text-amber-300">
                🟡 {t("home.aboutBadge")}
              </span>

              {/* Main Headline */}
              <h2 className="mt-3">
                <span className="text-4xl lg:text-5xl font-black text-foreground block">
                  {t("home.aboutHeading1")}
                </span>
                <span className="bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-600 bg-clip-text text-transparent drop-shadow-sm text-5xl lg:text-6xl font-extrabold tracking-tight block my-1">
                  {t("home.aboutHeading2")}
                </span>
                <span className="text-4xl lg:text-5xl font-black text-foreground block">
                  {t("home.aboutHeading3")}
                </span>
              </h2>

              {/* Description */}
              <p className="mt-6 text-slate-600 dark:text-muted-foreground text-sm leading-relaxed">
                {t("home.aboutDescPart1")}{" "}
                <span className="text-blue-600 dark:text-blue-400 font-semibold">
                  {t("home.aboutDescHighlight")}
                </span>{" "}
                {t("home.aboutDescPart2")}{" "}
                <strong className="font-bold text-foreground">
                  {t("home.aboutDescName")}
                </strong>
                {t("home.aboutDescPart3")}
              </p>

              {/* Dark Gold Instructor Card (Mr. MIDO) */}
              <motion.div
                whileHover={{ scale: 1.02, rotate: -0.5 }}
                transition={{ type: "spring", stiffness: 260, damping: 18 }}
                className="bg-gradient-to-r from-slate-950 via-slate-900 to-amber-950/80 rounded-2xl p-4 md:p-5 border border-amber-500/30 shadow-2xl dark:shadow-none relative overflow-hidden mt-6"
              >
                {/* Animated shimmer line across the card top */}
                <motion.div
                  className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/80 to-transparent"
                  animate={{ opacity: [0.3, 1, 0.3], scaleX: [0.6, 1, 0.6] }}
                  transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                />
                <div className="flex items-center gap-4">
                  {/* Mr. MIDO Avatar Photo */}
                  <div className="relative w-20 h-20 rounded-full p-[2px] bg-gradient-to-tr from-amber-400 via-yellow-200 to-amber-600 shadow-[0_0_15px_rgba(245,158,11,0.4)] flex-shrink-0">
                    <motion.div
                      animate={{ boxShadow: ["0 0 12px rgba(245,158,11,0.35)", "0 0 26px rgba(245,158,11,0.65)", "0 0 12px rgba(245,158,11,0.35)"] }}
                      transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                      className="w-full h-full rounded-full bg-slate-900 border border-amber-400/40 overflow-hidden relative"
                    >
                      <img
                        src="/image.png"
                        alt={t("home.instructorName")}
                        className="w-full h-full object-cover object-top transition-transform duration-300 hover:scale-105"
                      />
                    </motion.div>
                  </div>

                  <div>
                    <h3 className="text-amber-400 dark:text-amber-300 text-2xl font-bold font-serif">
                      {t("home.instructorShortName")}
                    </h3>
                    <span className="bg-amber-500/20 text-amber-300 dark:text-amber-300 text-[10px] font-bold px-2.5 py-1 rounded-full border border-amber-500/40 inline-block mt-2">
                      {t("home.instructorBadge")}
                    </span>
                  </div>
                </div>
                <p className="text-slate-400 dark:text-muted-foreground text-xs mt-3 flex items-center gap-1.5">
                  🏆 {t("home.instructorTagline")}
                </p>
              </motion.div>
            </motion.div>

            {/* ── RIGHT COLUMN: GLASSMORPHIC FEATURE CARDS ── */}
            <motion.div variants={fadeUp} className="lg:col-span-7">
              {/* Row 1: 3 Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {aboutFeatureCards.map((card, i) => (
                  <motion.div
                    key={card.id}
                    initial={{ opacity: 0, y: 24, scale: 0.94 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{ delay: i * 0.09, type: "spring", stiffness: 220, damping: 20 }}
                    whileHover={{ y: -6 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => handleAboutFeatureClick(card.id)}
                    className="group relative cursor-pointer hover:shadow-xl dark:hover:shadow-none hover:border-amber-300/60 dark:hover:border-amber-500/60 bg-card/80 backdrop-blur-md rounded-2xl p-5 border border-slate-100 shadow-lg dark:shadow-none dark:bg-white/[0.05] dark:border-white/10"
                  >
                    <div className="flex items-start justify-between">
                      <motion.div
                        whileHover={{ rotate: [0, -8, 8, 0], scale: 1.12 }}
                        transition={{ duration: 0.45 }}
                        className={`w-12 h-12 rounded-2xl flex items-center justify-center ${card.iconBox}`}
                      >
                        <card.icon className="w-6 h-6 text-white" />
                      </motion.div>
                      <div className={`flex h-9 w-9 items-center justify-center rounded-full text-white ${card.buttonBg} transition-transform duration-300 group-hover:translate-x-0.5`}>
                        <ArrowRight className="h-4 w-4" />
                      </div>
                    </div>
                    <p className={`mt-4 text-2xl font-extrabold leading-none tabular-nums ${card.countColor}`}>
                      {card.count}
                    </p>
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-muted-foreground font-semibold leading-snug group-hover:text-slate-900 dark:group-hover:text-foreground transition-colors">
                      {card.label}
                    </p>
                  </motion.div>
                ))}
              </div>

              {/* Row 2: 2 Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                {aboutSupportCards.map((card, i) => (
                  <motion.div
                    key={card.id}
                    initial={{ opacity: 0, y: 24, scale: 0.94 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{ delay: 0.28 + i * 0.09, type: "spring", stiffness: 220, damping: 20 }}
                    whileHover={{ y: -6 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => handleAboutFeatureClick(card.id)}
                    className="group relative cursor-pointer hover:shadow-xl dark:hover:shadow-none hover:border-amber-300/60 dark:hover:border-amber-500/60 bg-card/80 backdrop-blur-md rounded-2xl p-5 border border-slate-100 shadow-lg dark:shadow-none dark:bg-white/[0.05] dark:border-white/10"
                  >
                    <div className="flex items-start justify-between">
                      <motion.div
                        whileHover={{ rotate: [0, -8, 8, 0], scale: 1.12 }}
                        transition={{ duration: 0.45 }}
                        className={`w-12 h-12 rounded-2xl flex items-center justify-center ${card.iconBox}`}
                      >
                        <card.icon className="w-6 h-6 text-white" />
                      </motion.div>
                      <div className={`flex h-9 w-9 items-center justify-center rounded-full text-white ${card.buttonBg} transition-transform duration-300 group-hover:translate-x-0.5`}>
                        <ArrowRight className="h-4 w-4" />
                      </div>
                    </div>
                    <h3 className="mt-4 text-base font-bold text-foreground group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {card.title}
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground dark:text-muted-foreground font-medium leading-snug">
                      {card.subtitle}
                    </p>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </div>

          {/* ── BOTTOM LUXURY STATS BANNER (FULL WIDTH) ── */}
          <motion.div
            variants={staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-40px" }}
            className="w-full bg-gradient-to-r from-slate-950 via-slate-900 to-amber-950 rounded-2xl p-6 md:p-8 border border-amber-500/30 shadow-2xl dark:shadow-none mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-center relative overflow-hidden"
          >
            {/* Slow moving sheen across the dark banner */}
            <motion.div
              className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-amber-400/10 to-transparent"
              animate={{ x: ["-120%", "320%"] }}
              transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut", repeatDelay: 2.5 }}
            />
            {bannerStats.map((stat) => (
              <motion.div key={stat.label} variants={popIn} className="flex items-center gap-4 relative">
                <motion.div
                  whileHover={{ scale: 1.15, rotate: 8 }}
                  transition={{ type: "spring", stiffness: 300, damping: 15 }}
                  className={`w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 ${stat.iconBg}`}
                >
                  <stat.icon className="w-5 h-5 text-white" />
                </motion.div>
                <div>
                  <AnimatedCounter
                    value={stat.rawValue}
                    loading={liveStats.loading}
                    format={counterFormat}
                    className="text-2xl font-extrabold text-white leading-none tabular-nums block"
                  />
                  <p className="text-xs text-amber-100/70 dark:text-amber-300/70 font-semibold mt-1">
                    {stat.label}
                  </p>
                  <p className="text-[10px] text-slate-400 dark:text-muted-foreground mt-0.5">
                    {stat.subtitle}
                  </p>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </motion.div>

        {/* ── Study Levels Section ── */}
        <ChooseLevelSection
          onNavigate={onNavigate}
          onSelect={(systemId, gradeId) => {
            onNavigate(`level`, `${systemId}-${gradeId}`);
          }}
        />

        {/* ── Featured Summaries Section ── */}
        <div className="space-y-4 pt-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: 0.5 }}
            className="flex items-center justify-between px-1"
          >
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-extrabold tracking-tight text-foreground sm:text-2xl md:text-[26px]">
                {t("home.featuredMaterials")}
              </h2>
            </div>
            <button
              onClick={() => onNavigate("subjects")}
              className="group inline-flex items-center gap-2 self-center text-sm font-bold text-blue-600 transition-colors hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
            >
              {t("home.viewAll")}
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-blue-100 bg-blue-50 transition-all duration-300 group-hover:translate-x-0.5 group-hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/10 dark:group-hover:bg-blue-500/20">
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </button>
          </motion.div>

          {summariesLoading || subjectsLoading ? (
            <div className="rounded-[28px] border border-white/70 bg-card/60 dark:border-white/10 dark:bg-white/[0.04] p-14 text-center shadow-[inset_0_2px_8px_rgba(255,255,255,0.7),0_12px_32px_rgba(15,23,42,0.08)] dark:shadow-none backdrop-blur">
              <div className="mx-auto mb-5 h-24 w-24 animate-pulse opacity-70">
                <Paper3DGlass />
              </div>
              <p className="font-medium text-muted-foreground dark:text-muted-foreground">{t("home.loadingSummaries")}</p>
            </div>
          ) : displaySummaries.length === 0 ? (
            <div className="rounded-[28px] border border-white/70 bg-card/60 dark:border-white/10 dark:bg-white/[0.04] p-14 text-center shadow-[inset_0_2px_8px_rgba(255,255,255,0.7),0_12px_32px_rgba(15,23,42,0.08)] dark:shadow-none backdrop-blur">
              <div className="mx-auto mb-6 h-28 w-28 opacity-80">
                <Paper3DGlass />
              </div>
              <p className="text-base font-semibold text-slate-600 dark:text-foreground">
                {t("home.noSummaries")}
              </p>
              <p className="mt-2 text-sm text-slate-400 dark:text-muted-foreground">
                {t("home.noSummariesDesc")}
              </p>
            </div>
          ) : (
            <div className="rounded-[28px] border border-white/70 bg-card/60 dark:border-white/10 dark:bg-white/[0.04] p-6 shadow-[inset_0_2px_8px_rgba(255,255,255,0.7),0_12px_32px_rgba(15,23,42,0.08)] dark:shadow-none backdrop-blur sm:p-8">
              <motion.div
                variants={staggerContainer}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, margin: "-40px" }}
                className="summary-grid"
              >
                {displaySummaries.map((summary: SummaryWithRatings) => {
                  const canEdit = user && (isAdmin || summary.user_id === user.id);

                  return (
                    <motion.div
                      key={summary.id}
                      variants={fadeUp}
                      whileHover={{ y: -6, transition: { type: "spring", stiffness: 300, damping: 20 } }}
                      className="group rounded-[24px] border border-white/70 bg-card/80 dark:border-white/10 dark:bg-white/[0.05] p-5 shadow-sm dark:shadow-none backdrop-blur-md transition-colors duration-300 hover:border-blue-200 dark:hover:border-blue-500/40 hover:shadow-md dark:hover:shadow-none hover:shadow-blue-500/10 cursor-pointer"
                      onClick={() => {
                        trackSummaryClick(summary.id, "trending_click");
                        onNavigate("summary", summary.id);
                      }}
                    >
                      <div className="flex justify-between items-start mb-3">
                        <h3 className="text-base font-bold text-foreground line-clamp-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                          {summary.title}
                        </h3>
                        {canEdit && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEditSummary(summary);
                            }}
                            className="text-slate-400 hover:text-blue-600 dark:text-muted-foreground dark:hover:text-blue-400 p-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-all"
                            title={t("home.editSummary")}
                          >
                            <svg
                              className="w-4 h-4"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                              />
                            </svg>
                          </button>
                        )}
                      </div>

                      <div className="space-y-2 mb-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground dark:text-muted-foreground">
                            <BookOpen className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />
                            <span className="truncate">{summary.subject}</span>
                          </div>
                          {summary.avg_rating > 0 && (
                            <div className="flex items-center gap-1 bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 px-2 py-0.5 rounded-lg text-[10px] font-bold border border-amber-100 dark:border-amber-500/30">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-400 dark:text-amber-300" />
                              <span>{summary.avg_rating}</span>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground dark:text-muted-foreground">
                          <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-muted-foreground" />
                          <span className="truncate">{summary.year}</span>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-slate-100 dark:border-border">
                        <p className="text-xs text-muted-foreground dark:text-muted-foreground line-clamp-2 leading-relaxed">
                          {summary.content}
                        </p>
                      </div>
                    </motion.div>
                  );
                })}
              </motion.div>
            </div>
          )}
        </div>

        <EditSummaryModal
          summary={editingSummary}
          isOpen={showEditModal}
          onClose={() => setShowEditModal(false)}
          onSave={handleSaveSummary}
        />
        </div>
    </div>
  );
}

export default HomePage;
