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
} from "lucide-react";
import { motion } from "framer-motion";
import {
  School3DGlass,
  Book3DGlass,
  GraduationCap3DGlass,
  Paper3DGlass,
} from "../components/ui/3d/Level3DGlassIcons";
import { supabase } from "../lib/supabase";
import { useSummaries } from "../hooks/useSummaries";
import { useSubjects } from "../hooks/useSubjects";
import { useAuth } from "../contexts/AuthContext";
import { useAnalytics } from "../hooks/useAnalytics";
import { EditSummaryModal } from "../components/EditSummaryModal";
import { PremiumHero } from "../components/PremiumHero";
import { FeatureCards } from "../components/FeatureCards";
import { SummaryWithRatings } from "../types/database";
import { normalizeAcademicLevel } from "../constants/academic";

interface HomePageProps {
  onNavigate: (page: string, id?: string) => void;
}

/* Golden twinkling sparkle used around the section titles */
function TitleSparkle({ className }: { className?: string }) {
  return (
    <motion.svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      animate={{ scale: [1, 1.22, 1], opacity: [0.75, 1, 0.75], rotate: [0, 14, 0] }}
      transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
    >
      <path
        d="M12 2C12.8 7 17 11.2 22 12C17 12.8 12.8 17 12 22C11.2 17 7 12.8 2 12C7 11.2 11.2 7 12 2Z"
        fill="url(#titleSparkleGrad)"
      />
      <defs>
        <linearGradient id="titleSparkleGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
    </motion.svg>
  );
}

/* Faint themed line-art decorations inside each level card */
function FaintArt({ type, color }: { type: string; color: string }) {
  const pos =
    type === "book"
      ? "-left-10 -bottom-8 rotate-12"
      : "-right-10 -bottom-8 -rotate-6";

  return (
    <div
      className={`pointer-events-none absolute ${pos} w-44 h-44 opacity-[0.10]`}
      style={{ color }}
      aria-hidden
    >
      {type === "school" && (
        <svg viewBox="0 0 100 100" fill="none" className="w-full h-full">
          <path
            d="M18 90V36l32-18 32 18v54"
            stroke="currentColor"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M32 90V50h36v40"
            stroke="currentColor"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M50 12v10" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
          <path d="M42 64h16M42 74h16" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        </svg>
      )}
      {type === "book" && (
        <svg viewBox="0 0 100 100" fill="none" className="w-full h-full">
          <path
            d="M50 22c-8-6-18-9-30-9v62c12 0 22 3 30 9 8-6 18-9 30-9V13c-12 0-22 3-30 9z"
            stroke="currentColor"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M50 22v62" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
          <path d="M34 30v26M66 30v26" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        </svg>
      )}
      {type === "trophy" && (
        <svg viewBox="0 0 100 100" fill="none" className="w-full h-full">
          <path
            d="M32 16h36v12c0 15-8 23-18 23S32 43 32 28V16z"
            stroke="currentColor"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M32 22h-9c0 10 7 17 15 19" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
          <path d="M68 22h9c0 10-7 17-15 19" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
          <path d="M50 54v16M38 74h24" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
}

function HomePage({ onNavigate }: HomePageProps) {
  const { user, isAdmin } = useAuth();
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

  useEffect(() => {
    let cancelled = false;

    const fetchStats = async () => {
      try {
        const promises: any[] = [
          supabase.from("profiles").select("*", { count: "exact", head: true }),
          supabase.from("summaries").select("id", { count: "exact", head: true }),
          supabase.from("quizzes").select("id", { count: "exact", head: true }),
        ];
        if (user) {
          promises.push(
            supabase.from("unit_videos").select("id", { count: "exact", head: true })
          );
        }
        const [studentsRes, summariesRes, quizzesRes, videosRes] =
          await Promise.all(promises);
        if (cancelled) return;

        const students = Math.max(0, (studentsRes.count ?? 0) - 1);
        const videos = videosRes?.count ?? 0;
        const materials = summariesRes.count ?? 0;
        const quizzes = quizzesRes.count ?? 0;

        setLiveStats({ students, videos, materials, quizzes, loading: false });
      } catch (err) {
        console.error("Failed to fetch platform stats:", err);
        if (!cancelled) setLiveStats((prev) => ({ ...prev, loading: false }));
      }
    };
    fetchStats();

    return () => {
      cancelled = true;
    };
  }, [user]);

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

  const levelCards = [
    {
      id: "1",
      level: "1st Secondary",
      description: "Begin your English journey with foundational grammar and vocabulary",
      badge: "Term 1 & 2",
      badgeClass: "bg-blue-50 text-blue-700 border border-blue-200/80 text-[11px] font-extrabold px-3 py-1 rounded-full",
      icon: School3DGlass,
      glow: "bg-blue-400/40",
      buttonBg: "bg-gradient-to-r from-sky-400 to-blue-500 hover:from-blue-500 hover:to-blue-600",
      arrowColor: "text-blue-600",
      titleHover: "group-hover:text-blue-600",
      borderHover: "hover:border-blue-300/80 hover:shadow-blue-500/10",
      faint: "school",
      faintColor: "#3b82f6",
    },
    {
      id: "2",
      level: "2nd Secondary",
      description: "Advance your skills with literature and complex structures",
      badge: "Full Syllabus",
      badgeClass: "bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[11px] font-extrabold px-3 py-1 rounded-full",
      icon: Book3DGlass,
      glow: "bg-emerald-400/40",
      buttonBg: "bg-gradient-to-r from-emerald-400 to-green-500 hover:from-green-500 hover:to-emerald-600",
      arrowColor: "text-emerald-600",
      titleHover: "group-hover:text-emerald-600",
      borderHover: "hover:border-emerald-300/80 hover:shadow-emerald-500/10",
      faint: "book",
      faintColor: "#10b981",
    },
    {
      id: "3",
      level: "3rd Secondary",
      description: "Master English with advanced composition and analysis",
      badge: "Thanaweya Amma 🎓",
      badgeClass: "bg-amber-50 text-amber-800 border border-amber-300/80 text-[11px] font-extrabold px-3 py-1 rounded-full shadow-sm",
      icon: GraduationCap3DGlass,
      glow: "bg-amber-400/40",
      buttonBg: "bg-gradient-to-r from-amber-400 to-orange-500 hover:from-orange-500 hover:to-amber-600",
      arrowColor: "text-amber-600",
      titleHover: "group-hover:text-amber-600",
      borderHover: "hover:border-amber-300/80 hover:shadow-amber-500/10",
      faint: "trophy",
      faintColor: "#f59e0b",
    },
  ];

  const handleLevelClick = (levelId: string) => {
    onNavigate(`level`, levelId);
  };

  const getUserLevelId = () => {
    const normalized = normalizeAcademicLevel(user?.user_metadata?.academic_level);
    if (normalized === "1st Secondary") return "1";
    if (normalized === "2nd Secondary") return "2";
    if (normalized === "3rd Secondary") return "3";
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
      label: "HD Video Lessons For All Levels",
      iconBox: "bg-gradient-to-br from-blue-500 to-blue-700 shadow-lg shadow-blue-500/30",
      countColor: "text-blue-600",
      buttonBg: "bg-blue-600 shadow-md shadow-blue-600/30",
    },
    {
      id: "materials",
      icon: FileText,
      count: formatStat(liveStats.materials, liveStats.loading),
      label: "Study Resources & Guides",
      iconBox: "bg-gradient-to-br from-purple-500 to-purple-700 shadow-lg shadow-purple-500/30",
      countColor: "text-purple-600",
      buttonBg: "bg-purple-600 shadow-md shadow-purple-600/30",
    },
    {
      id: "quizzes",
      icon: ClipboardCheck,
      count: formatStat(liveStats.quizzes, liveStats.loading),
      label: "Interactive Quizzes & Tests",
      iconBox: "bg-gradient-to-br from-emerald-500 to-emerald-700 shadow-lg shadow-emerald-500/30",
      countColor: "text-emerald-600",
      buttonBg: "bg-emerald-600 shadow-md shadow-emerald-600/30",
    },
  ];

  const aboutSupportCards = [
    {
      id: "progress",
      icon: BarChart3,
      title: "Progress Tracking",
      subtitle: "Track your progress and improve step by step",
      iconBox: "bg-gradient-to-br from-orange-500 to-orange-700 shadow-lg shadow-orange-500/30",
      buttonBg: "bg-orange-600 shadow-md shadow-orange-600/30",
    },
    {
      id: "support",
      icon: Headphones,
      title: "Expert Support",
      subtitle: "Get help from our team anytime you need",
      iconBox: "bg-gradient-to-br from-purple-500 to-purple-700 shadow-lg shadow-purple-500/30",
      buttonBg: "bg-purple-600 shadow-md shadow-purple-600/30",
    },
  ];

  const bannerStats = [
    {
      icon: GraduationCap,
      value: formatStat(liveStats.students, liveStats.loading),
      label: "Active Students",
      subtitle: "Learning with us every day",
      iconBg: "bg-gradient-to-br from-blue-500 to-blue-700 shadow-[0_0_20px_rgba(59,130,246,0.5)]",
    },
    {
      icon: Play,
      value: formatStat(liveStats.videos, liveStats.loading),
      label: "Video Lessons",
      subtitle: "High-quality content for all levels",
      iconBg: "bg-gradient-to-br from-emerald-500 to-emerald-700 shadow-[0_0_20px_rgba(16,185,129,0.5)]",
    },
    {
      icon: FileText,
      value: formatStat(liveStats.materials, liveStats.loading),
      label: "Study Materials",
      subtitle: "PDFs, worksheets and guides",
      iconBg: "bg-gradient-to-br from-purple-500 to-purple-700 shadow-[0_0_20px_rgba(168,85,247,0.5)]",
    },
    {
      icon: Trophy,
      value: formatStat(liveStats.quizzes, liveStats.loading),
      label: "Interactive Learning",
      subtitle: "Engaging content for every student",
      iconBg: "bg-gradient-to-br from-amber-500 to-amber-700 shadow-[0_0_20px_rgba(245,158,11,0.5)]",
    },
  ];

  return (
    <div className="space-y-8 bg-[#FAF8F5]">
        {/* ── 3. TOP 4 QUICK FEATURE CARDS ── */}
        <FeatureCards />

        {/* ── 4. "SECRET ROOM" HERO BANNER ── */}
        <PremiumHero onNavigate={onNavigate} />

        {/* ── 5. BOTTOM SECTION ("ABOUT AL-NAZIR PLATFORM") ── */}
        <div className="bg-[#FAF9F6] p-6 md:p-10 rounded-[36px] border border-amber-100/60 shadow-xl relative overflow-hidden mt-8">
          {/* Two-Column Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start w-full">
            {/* ── LEFT COLUMN: TEXT + MR. MIDO CARD ── */}
            <div className="lg:col-span-5">
              {/* Top Badge */}
              <span className="bg-amber-100/80 border border-amber-300/60 text-amber-900 text-xs font-bold px-3 py-1 rounded-full inline-flex items-center gap-1.5 mb-4">
                🟡 ABOUT US
              </span>

              {/* Main Headline */}
              <h2 className="mt-3">
                <span className="text-4xl lg:text-5xl font-black text-slate-900 block">
                  About
                </span>
                <span className="bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-600 bg-clip-text text-transparent drop-shadow-sm font-sans text-5xl lg:text-6xl font-extrabold tracking-tight block my-1">
                  Al-Nazir
                </span>
                <span className="text-4xl lg:text-5xl font-black text-slate-900 block">
                  Platform
                </span>
              </h2>

              {/* Description */}
              <p className="mt-6 text-slate-600 text-sm leading-relaxed">
                Al-Nazir English Platform is an interactive learning space designed to help
                students master{" "}
                <span className="text-blue-600 font-semibold">English language skills</span> with
                confidence. Created by{" "}
                <strong className="font-bold text-slate-900">Mr. Mohamed Abdelnaby</strong>, the
                platform provides high-quality video lessons, study materials, quizzes, and tracking
                tools to support your learning journey.
              </p>

              {/* Dark Gold Instructor Card (Mr. MIDO) */}
              <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-amber-950/80 rounded-2xl p-4 md:p-5 border border-amber-500/30 shadow-2xl relative overflow-hidden mt-6">
                <div className="flex items-center gap-4">
                  {/* Mr. MIDO Avatar Photo */}
                  <div className="relative w-20 h-20 rounded-full p-[2px] bg-gradient-to-tr from-amber-400 via-yellow-200 to-amber-600 shadow-[0_0_15px_rgba(245,158,11,0.4)] flex-shrink-0">
                    <div className="w-full h-full rounded-full bg-slate-900 border border-amber-400/40 overflow-hidden relative">
                      <img
                        src="/image.png"
                        alt="Mr. Mohamed Abdelnaby (Mr. MIDO)"
                        className="w-full h-full object-cover object-top transition-transform duration-300 hover:scale-105"
                      />
                    </div>
                  </div>

                  <div>
                    <h3 className="text-amber-400 text-2xl font-bold font-serif">
                      Mr. MIDO
                    </h3>
                    <span className="bg-amber-500/20 text-amber-300 text-[10px] font-bold px-2.5 py-1 rounded-full border border-amber-500/40 inline-block mt-2">
                      Founder & English Instructor
                    </span>
                  </div>
                </div>
                <p className="text-slate-400 text-xs mt-3 flex items-center gap-1.5">
                  🏆 Empowering Secondary Students for Excellence
                </p>
              </div>
            </div>

            {/* ── RIGHT COLUMN: GLASSMORPHIC FEATURE CARDS ── */}
            <div className="lg:col-span-7">
              {/* Row 1: 3 Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {aboutFeatureCards.map((card) => (
                  <div
                    key={card.id}
                    onClick={() => handleAboutFeatureClick(card.id)}
                    className="group relative cursor-pointer transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:border-amber-300/60 active:scale-95 bg-white/80 backdrop-blur-md rounded-2xl p-5 border border-slate-100 shadow-lg"
                  >
                    <div className="flex items-start justify-between">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${card.iconBox} transition-transform duration-300 group-hover:scale-105`}>
                        <card.icon className="w-6 h-6 text-white" />
                      </div>
                      <div className={`flex h-9 w-9 items-center justify-center rounded-full text-white ${card.buttonBg} transition-transform duration-300 group-hover:translate-x-0.5`}>
                        <ArrowRight className="h-4 w-4" />
                      </div>
                    </div>
                    <p className={`mt-4 text-2xl font-extrabold leading-none tabular-nums ${card.countColor}`}>
                      {card.count}
                    </p>
                    <p className="mt-1.5 text-xs text-slate-600 font-semibold leading-snug group-hover:text-slate-900 transition-colors">
                      {card.label}
                    </p>
                  </div>
                ))}
              </div>

              {/* Row 2: 2 Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                {aboutSupportCards.map((card) => (
                  <div
                    key={card.id}
                    onClick={() => handleAboutFeatureClick(card.id)}
                    className="group relative cursor-pointer transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:border-amber-300/60 active:scale-95 bg-white/80 backdrop-blur-md rounded-2xl p-5 border border-slate-100 shadow-lg"
                  >
                    <div className="flex items-start justify-between">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${card.iconBox} transition-transform duration-300 group-hover:scale-105`}>
                        <card.icon className="w-6 h-6 text-white" />
                      </div>
                      <div className={`flex h-9 w-9 items-center justify-center rounded-full text-white ${card.buttonBg} transition-transform duration-300 group-hover:translate-x-0.5`}>
                        <ArrowRight className="h-4 w-4" />
                      </div>
                    </div>
                    <h3 className="mt-4 text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                      {card.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 font-medium leading-snug">
                      {card.subtitle}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ── BOTTOM LUXURY STATS BANNER (FULL WIDTH) ── */}
          <div className="w-full bg-gradient-to-r from-slate-950 via-slate-900 to-amber-950 rounded-2xl p-6 md:p-8 border border-amber-500/30 shadow-2xl mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-center">
            {bannerStats.map((stat) => (
              <div key={stat.label} className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 ${stat.iconBg}`}>
                  <stat.icon className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="text-2xl font-extrabold text-white leading-none tabular-nums">
                    {stat.value}
                  </p>
                  <p className="text-xs text-amber-100/70 font-semibold mt-1">
                    {stat.label}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {stat.subtitle}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Study Levels Section ── */}
        <div className="relative pt-12 pb-6">
          {/* Ambient colorful glow behind the glass cards */}
          <div className="pointer-events-none absolute inset-x-0 top-32 -z-10 flex justify-center">
            <div className="h-72 w-full max-w-5xl rounded-full bg-gradient-to-r from-blue-200/50 via-emerald-100/60 to-amber-200/50 blur-3xl" />
          </div>

          <div className="mb-10 text-center md:mb-12">
            {/* Golden starry sparkles + main title */}
            <div className="flex items-center justify-center gap-4 sm:gap-7">
              <span className="relative flex-shrink-0">
                <TitleSparkle className="h-7 w-7 sm:h-9 sm:w-9 text-amber-400" />
                <TitleSparkle className="absolute -top-3 -right-2 h-3.5 w-3.5 text-amber-300/80" />
                <span className="absolute -bottom-2 -left-3 h-2 w-2 rounded-full bg-amber-300/70" />
              </span>
              <h2 className="text-3xl font-black leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-[44px]">
                Choose Your{" "}
                <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 bg-clip-text text-transparent">
                  Level
                </span>
              </h2>
              <span className="relative flex-shrink-0">
                <TitleSparkle className="h-7 w-7 sm:h-9 sm:w-9 text-amber-400" />
                <TitleSparkle className="absolute -top-3 -left-2 h-3.5 w-3.5 text-amber-300/80" />
                <span className="absolute -bottom-2 -right-3 h-2 w-2 rounded-full bg-amber-300/70" />
              </span>
            </div>
            <p className="mx-auto mt-4 max-w-3xl text-base text-slate-500 sm:text-lg">
              Select your secondary year to access tailored English learning materials
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3 lg:gap-8">
            {levelCards.map((card, index) => (
              <motion.div
                key={card.level}
                onClick={() => handleLevelClick(card.id)}
                initial={{ opacity: 0, y: 28 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.55, delay: index * 0.1 }}
                whileHover={{ y: -10 }}
                className={`group relative cursor-pointer overflow-hidden rounded-[28px] border border-white/70 bg-white/70 p-7 shadow-[inset_0_2px_8px_rgba(255,255,255,0.75),0_14px_34px_rgba(15,23,42,0.10)] backdrop-blur-xl transition-all duration-300 hover:shadow-[inset_0_2px_8px_rgba(255,255,255,0.85),0_24px_56px_rgba(15,23,42,0.16)] sm:p-8 ${card.borderHover}`}
              >
                {/* Glass shine / highlights */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/60 via-white/10 to-transparent" />
                <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/50 blur-2xl" />
                <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/90 to-transparent" />

                {/* Faint themed background art */}
                <FaintArt type={card.faint} color={card.faintColor} />

                {/* Academic metadata badge — top right */}
                <div className="relative z-10 flex justify-end">
                  <span className={`inline-flex items-center ${card.badgeClass}`}>
                    {card.badge}
                  </span>
                </div>

                {/* Large 3D glass icon — top center */}
                <div className="relative z-10 mt-2 flex justify-center">
                  <div className="relative h-40 w-40">
                    <div className={`absolute inset-3 rounded-full opacity-50 blur-2xl ${card.glow}`} />
                    <div className="relative h-full w-full">
                      <card.icon />
                    </div>
                  </div>
                </div>

                <h3
                  className={`relative z-10 mt-5 text-center text-2xl font-extrabold tracking-tight text-slate-900 transition-colors duration-300 ${card.titleHover}`}
                >
                  {card.level}
                </h3>
                <p className="relative z-10 mt-2 text-center text-sm leading-relaxed text-slate-500">
                  {card.description}
                </p>

                {/* Access Materials button */}
                <div className="relative z-10 mt-7">
                  <button
                    type="button"
                    className={`flex w-full items-center justify-center gap-2.5 rounded-full px-5 py-3.5 text-sm font-bold text-white shadow-lg transition-all duration-300 hover:shadow-xl active:scale-[0.97] ${card.buttonBg}`}
                  >
                    <span>Access Materials</span>
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-sm">
                      <ArrowRight
                        className={`h-3.5 w-3.5 ${card.arrowColor} transition-transform duration-300 group-hover:translate-x-0.5`}
                      />
                    </span>
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* ── Featured Summaries Section ── */}
        <div className="space-y-4 pt-4">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-3">
              <span className="h-8 w-1.5 rounded-full bg-gradient-to-b from-blue-500 to-blue-400 shadow-sm shadow-blue-500/30" />
              <h2 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl md:text-[26px]">
                Featured Materials
              </h2>
            </div>
            <button
              onClick={() => onNavigate("subjects")}
              className="group inline-flex items-center gap-2 text-sm font-bold text-blue-600 transition-colors hover:text-blue-700"
            >
              View All
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-blue-100 bg-blue-50 transition-all duration-300 group-hover:translate-x-0.5 group-hover:bg-blue-100">
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </button>
          </div>

          {summariesLoading || subjectsLoading ? (
            <div className="rounded-[28px] border border-white/70 bg-white/60 p-14 text-center shadow-[inset_0_2px_8px_rgba(255,255,255,0.7),0_12px_32px_rgba(15,23,42,0.08)] backdrop-blur-xl">
              <div className="mx-auto mb-5 h-24 w-24 animate-pulse opacity-70">
                <Paper3DGlass />
              </div>
              <p className="font-medium text-slate-500">Loading summaries...</p>
            </div>
          ) : displaySummaries.length === 0 ? (
            <div className="rounded-[28px] border border-white/70 bg-white/60 p-14 text-center shadow-[inset_0_2px_8px_rgba(255,255,255,0.7),0_12px_32px_rgba(15,23,42,0.08)] backdrop-blur-xl">
              <div className="mx-auto mb-6 h-28 w-28 opacity-80">
                <Paper3DGlass />
              </div>
              <p className="text-base font-semibold text-slate-600">
                No approved summaries for active subjects currently
              </p>
              <p className="mt-2 text-sm text-slate-400">
                New summaries and materials will appear here as soon as they're approved.
              </p>
            </div>
          ) : (
            <div className="rounded-[28px] border border-white/70 bg-white/60 p-6 shadow-[inset_0_2px_8px_rgba(255,255,255,0.7),0_12px_32px_rgba(15,23,42,0.08)] backdrop-blur-xl sm:p-8">
              <div className="summary-grid">
                {displaySummaries.map((summary: SummaryWithRatings) => {
                  const canEdit = user && (isAdmin || summary.user_id === user.id);

                  return (
                    <div
                      key={summary.id}
                      className="group rounded-[24px] border border-white/70 bg-white/80 p-5 shadow-sm backdrop-blur-md transition-all duration-300 hover:border-blue-200 hover:shadow-md hover:shadow-blue-500/10"
                      onClick={() => {
                        trackSummaryClick(summary.id, "trending_click");
                        onNavigate("summary", summary.id);
                      }}
                    >
                      <div className="flex justify-between items-start mb-3">
                        <h3 className="text-base font-bold text-slate-900 line-clamp-2 group-hover:text-blue-600 transition-colors">
                          {summary.title}
                        </h3>
                        {canEdit && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEditSummary(summary);
                            }}
                            className="text-slate-400 hover:text-blue-600 p-1.5 rounded-lg hover:bg-blue-50 transition-all"
                            title="Edit Summary"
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
                          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                            <BookOpen className="w-3.5 h-3.5 text-blue-500" />
                            <span className="truncate">{summary.subject}</span>
                          </div>
                          {summary.avg_rating > 0 && (
                            <div className="flex items-center gap-1 bg-amber-50 text-amber-600 px-2 py-0.5 rounded-lg text-[10px] font-bold border border-amber-100">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                              <span>{summary.avg_rating}</span>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span className="truncate">{summary.year}</span>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-slate-100">
                        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                          {summary.content}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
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
  );
}

export default HomePage;
