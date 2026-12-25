import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { motion } from "@/lib/motion";
import YouTubeThumbnailPlayer from "../components/YouTubeThumbnailPlayer";
import {
  X,
  Plus,
  Video,
  FileText,
  HelpCircle,
  Play,
  Download,
  Award,
  Layers,
  ArrowRight,
  MoreVertical,
  Trash2,
  Edit3,
} from "lucide-react";
import AddVideoForm from "../components/AddVideoForm";
import AddFileForm from "../components/AddFileForm";
import AddQuizForm from "../components/AddQuizForm";
import { CursorSpotlight } from "../components/CursorSpotlight";
import { SmartInsightCard } from "../components/SmartInsightCard";

const LEVEL_ID_MAP: Record<string, string> = {
  "1": "1st Secondary",
  "2": "2nd Secondary",
  "3": "3rd Secondary",
  "azhari-1": "Azhari 1st Secondary",
  "azhari-2": "Azhari 2nd Secondary",
  "azhari-3": "Azhari 3rd Secondary",
  "baccalaureate-2": "Baccalaureate 2nd Secondary",
  "preparatory-1": "1st Preparatory",
  "preparatory-2": "2nd Preparatory",
  "preparatory-3": "3rd Preparatory",
};

const ARABIC_LEVEL_MAP: Record<string, string> = {
  "1": "أولى ثانوي",
  "2": "ثانية ثانوي",
  "3": "ثالثة ثانوي",
  "azhari-1": "أولى ثانوي - أزهر",
  "azhari-2": "ثانية ثانوي - أزهر",
  "azhari-3": "ثالثة ثانوي - أزهر",
  "baccalaureate-2": "بكالوريا - 2 ثانوي",
  "preparatory-1": "أولى إعدادي",
  "preparatory-2": "ثانية إعدادي",
  "preparatory-3": "ثالثة إعدادي",
};

interface ContentItem {
  id: string;
  title: string;
  type: "video" | "file" | "quiz";
  url?: string;
  file_path?: string;
  description?: string;
  image_url?: string | null;
}

interface QuizMeta {
  image_url?: string | null;
  duration_seconds?: number | null;
  questionsCount?: number;
  bestScorePct?: number | null;
}

function getQuizIdFromUrl(url?: string): string | null {
  if (!url) return null;
  const parts = url.split("/").filter(Boolean);
  return parts[parts.length - 1] || null;
}

function formatDuration(seconds?: number | null): string | null {
  if (!seconds || seconds <= 0) return null;
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

function QuizAdminMenu({
  onEdit,
  onDelete,
  editLabel,
  deleteLabel,
}: {
  onEdit: () => void;
  onDelete: () => void;
  editLabel: string;
  deleteLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div ref={ref} className="absolute top-3 left-3 z-10" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm transition-colors hover:bg-black/65"
        aria-label="menu"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {open && (
        <div className="absolute left-0 top-10 w-36 overflow-hidden rounded-xl border border-zinc-700 bg-zinc-900 shadow-xl">
          <button
            type="button"
            onClick={() => { setOpen(false); onEdit(); }}
            className="flex w-full items-center gap-2 px-3 py-2 text-xs font-bold text-zinc-200 hover:bg-white/[0.06]"
          >
            <Edit3 className="h-3.5 w-3.5" />
            {editLabel}
          </button>
          <button
            type="button"
            onClick={() => { setOpen(false); onDelete(); }}
            className="flex w-full items-center gap-2 px-3 py-2 text-xs font-bold text-red-400 hover:bg-red-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {deleteLabel}
          </button>
        </div>
      )}
    </div>
  );
}

function QuizCard({
  item,
  quizId,
  meta,
  isAdmin,
  isAr,
  onStart,
  onEditQuiz,
  onDeleteLink,
}: {
  item: ContentItem;
  quizId: string | null;
  meta?: QuizMeta;
  isAdmin: boolean;
  isAr: boolean;
  onStart: (quizId: string) => void;
  onEditQuiz: () => void;
  onDeleteLink: () => void;
}) {
  const [coverFailed, setCoverFailed] = useState(false);
  const coverUrl = meta?.image_url || item.image_url || null;
  const duration = formatDuration(meta?.duration_seconds);
  const questionsCount = meta?.questionsCount ?? 0;
  const bestScore = meta?.bestScorePct ?? null;
  const hasAttempted = bestScore !== null;

  return (
    <CursorSpotlight>
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 20 }}
        className="group flex flex-col overflow-hidden rounded-3xl border border-zinc-800/50 bg-zinc-900/40 backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:border-amber-500/50 hover:shadow-[0_0_30px_rgba(245,158,11,0.15)]"
      >
        {/* Cover */}
        <div className="relative aspect-video w-full overflow-hidden bg-gradient-to-br from-amber-500/20 via-orange-500/10 to-transparent">
          {coverUrl && !coverFailed ? (
            <img
              src={coverUrl}
              alt={item.title}
              loading="lazy"
              onError={() => setCoverFailed(true)}
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-500/20 bg-amber-500/10 shadow-lg shadow-amber-500/10 transition-transform duration-300 group-hover:scale-110">
                <Award className="h-8 w-8 text-amber-400 dark:text-amber-300" />
              </div>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
          <span className="absolute top-3 right-3 rounded-full bg-black/45 px-2.5 py-1 text-[10px] font-black tracking-wide text-amber-300 backdrop-blur-sm">
            {isAr ? "اختبار" : "QUIZ"}
          </span>
          {hasAttempted && (
            <span className="absolute bottom-3 right-3 rounded-full bg-emerald-500/90 px-2.5 py-1 text-[10px] font-black text-white">
              {isAr ? `أفضل نتيجة ${bestScore}%` : `Best ${bestScore}%`}
            </span>
          )}
          {isAdmin && (
            <QuizAdminMenu
              onEdit={onEditQuiz}
              onDelete={onDeleteLink}
              editLabel={isAr ? "تعديل الاختبار" : "Edit quiz"}
              deleteLabel={isAr ? "حذف من الوحدة" : "Remove from unit"}
            />
          )}
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col gap-3 p-5">
          <div>
            <h3 className="text-base font-bold leading-snug text-white transition-colors group-hover:text-amber-300">
              {item.title}
            </h3>
            {item.description && item.description !== "No description provided" && (
              <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-zinc-400">{item.description}</p>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {questionsCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 text-[10px] font-bold text-zinc-300">
                <HelpCircle className="h-3 w-3 text-amber-400" />
                {questionsCount} {isAr ? "سؤال" : "questions"}
              </span>
            )}
            {duration && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 text-[10px] font-bold text-zinc-300">
                ⏱ {duration}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => quizId && onStart(quizId)}
            disabled={!quizId}
            className="mt-auto inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2.5 text-sm font-bold text-black shadow-lg shadow-amber-500/10 transition-all hover:opacity-95 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
          >
            <Play className="h-4 w-4" />
            {hasAttempted
              ? (isAr ? "أعد الاختبار" : "Retake Quiz")
              : (isAr ? "ابدأ الاختبار" : "Start Quiz")}
          </button>
        </div>
      </motion.div>
    </CursorSpotlight>
  );
}

export default function UnitPage() {
  const { levelId, unitId } = useParams<{ levelId: string; unitId: string }>();
  const navigate = useNavigate();
  const { isAdmin, user } = useAuth();
  const { language, t, dir } = useLanguage();

  const [unit, setUnit] = useState<any>(null);
  const [contentItems, setContentItems] = useState<ContentItem[]>([]);
  const [quizMeta, setQuizMeta] = useState<Record<string, QuizMeta>>({});
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [activeTab, setActiveTab] = useState<"videos" | "files" | "quizzes">("videos");
  const [showAddVideo, setShowAddVideo] = useState(false);
  const [showAddFile, setShowAddFile] = useState(false);
  const [showAddQuiz, setShowAddQuiz] = useState(false);

  const levelName =
    levelId && LEVEL_ID_MAP[levelId]
      ? language === "ar"
        ? ARABIC_LEVEL_MAP[levelId]
        : LEVEL_ID_MAP[levelId]
      : language === "ar"
        ? `المستوى ${levelId}`
        : `Level ${levelId}`;
  const unitNumber = unit?.order_index ?? unit?.id ?? "?";
  const videosCount = contentItems.filter((c) => c.type === "video").length;
  const totalContent = contentItems.length;
  const unitProgress = totalContent > 0 ? Math.round((videosCount / Math.max(1, totalContent)) * 100) : 0;
  const dynamicUnitTitle =
    unit?.title ||
    unit?.name ||
    unit?.unit_title ||
    unit?.title_en ||
    unit?.title_ar ||
    (language === "ar" ? "تفاصيل الوحدة" : "Unit Details");

  useEffect(() => {
    if (!unitId) return;
    const fetchUnit = async () => {
      const { data, error } = await supabase
        .from("units")
        .select("id, level_id, title, unit_name, unit_number, description, order_index, image_url, secondary_level, system")
        .eq("id", unitId)
        .single();
      if (!error) {
        setUnit(data);
        setHeroImgFailed(false);
      }
    };
    fetchUnit();
  }, [unitId]);

  const fetchedContentRef = useRef(false);

  const fetchContent = useCallback(async () => {
    if (!unitId) return;
    if (fetchedContentRef.current) return;
    fetchedContentRef.current = true;
    const { data, error } = await supabase
      .from("content_items")
      .select("id, unit_id, course_id, title, type, url, description, image_url, order_index")
      .eq("unit_id", unitId);
    if (!error && data) setContentItems(data);
  }, [unitId]);

  useEffect(() => {
    fetchContent();
  }, [fetchContent]);

  // Enrich quiz cards with cover image, duration, question count and the
  // current student's best score (when available).
  useEffect(() => {
    const quizItems = contentItems.filter((c) => c.type === "quiz");
    const ids = quizItems
      .map((q) => getQuizIdFromUrl(q.url))
      .filter((id): id is string => !!id);
    if (ids.length === 0) {
      setQuizMeta({});
      return;
    }

    let cancelled = false;
    (async () => {
      try {
      const [{ data: quizzes }, { data: questions }, { data: attempts }] =
        await Promise.all([
          supabase
            .from("quizzes")
            .select("id, image_url, duration_seconds")
            .in("id", ids),
          supabase
            .from("quiz_questions")
            .select("quiz_id")
            .in("quiz_id", ids),
          user?.id
            ? supabase
                .from("quiz_attempts")
                .select("quiz_id, score, total_questions")
                .eq("user_id", user.id)
                .in("quiz_id", ids)
            : Promise.resolve({ data: [] as any[] }),
        ]);
      if (cancelled) return;

      const questionCounts: Record<string, number> = {};
      (questions || []).forEach((row: any) => {
        if (row.quiz_id) questionCounts[row.quiz_id] = (questionCounts[row.quiz_id] || 0) + 1;
      });
      const bestScores: Record<string, number> = {};
      (attempts || []).forEach((row: any) => {
        if (!row.quiz_id || !row.total_questions) return;
        const pct = Math.round((row.score / row.total_questions) * 100);
        bestScores[row.quiz_id] = Math.max(bestScores[row.quiz_id] ?? 0, pct);
      });

      const meta: Record<string, QuizMeta> = {};
      (quizzes || []).forEach((quiz: any) => {
        meta[quiz.id] = {
          image_url: quiz.image_url ?? null,
          duration_seconds: quiz.duration_seconds ?? null,
          questionsCount: questionCounts[quiz.id] ?? 0,
          bestScorePct: bestScores[quiz.id] ?? null,
        };
      });
      setQuizMeta(meta);
      } catch (err) {
        console.warn("[UnitPage] Failed to load quiz metadata:", err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [contentItems, user?.id]);

  const filtered = {
    videos: contentItems.filter((c) => c.type === "video"),
    files: contentItems.filter((c) => c.type === "file"),
    quizzes: contentItems.filter((c) => c.type === "quiz"),
  };

  const tabConfig = [
    {
      key: "videos" as const,
      label: language === "ar" ? "الفيديوهات" : "Videos",
      icon: <Video className="w-4 h-4" />,
      count: filtered.videos.length,
      color: "blue",
    },
    {
      key: "files" as const,
      label: language === "ar" ? "الملفات" : "Files",
      icon: <FileText className="w-4 h-4" />,
      count: filtered.files.length,
      color: "emerald",
    },
    {
      key: "quizzes" as const,
      label: language === "ar" ? "الاختبارات" : "Quizzes",
      icon: <Award className="w-4 h-4" />,
      count: filtered.quizzes.length,
      color: "amber",
    },
  ];

  const renderVideo = (v: ContentItem) => (
    <YouTubeThumbnailPlayer videoUrl={v.url!} title={v.title} />
  );

  return (
    <div className="min-h-screen p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-8">
      {/* Hero Banner */}
      {unit && (
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full rounded-3xl bg-gradient-to-r from-[#0F0C20] via-[#1A1638] to-[#2D1B4E] text-white p-6 md:p-8 relative overflow-hidden shadow-lg dark:shadow-none mb-6 border border-blue-900/40"
        >
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500" />
          {unit?.image_url && !heroImgFailed && (
            <img
              src={unit.image_url}
              alt=""
              aria-hidden
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 h-full w-full object-cover opacity-20 blur-[2px] scale-105"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-l from-[#0F0C20]/80 via-[#1A1638]/60 to-[#2D1B4E]/40" />
          <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl translate-y-1/2 -translate-x-1/4" />

          <div className="relative z-10">
            <button
              onClick={() => navigate(`/level/${levelId}`)}
              className="flex items-center gap-2 text-sm text-slate-400 dark:text-muted-foreground hover:text-amber-400 dark:hover:text-amber-300 transition-colors mb-6 group"
            >
              <ArrowRight className="w-4 h-4 rotate-180 group-hover:-translate-x-1 transition-transform" />
              {language === "ar" ? "ارجع للوحدات" : "Back to Units"}
            </button>

            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
              <div className="flex-1">
                <span className="inline-block bg-amber-400/20 text-amber-300 dark:text-amber-300 border border-amber-400/40 text-[10px] font-bold px-3 py-0.5 rounded-full">
                  {language === "ar" ? "الوحدة الحالية" : "CURRENT UNIT"}
                </span>
                <h1 className="text-2xl md:text-3xl font-extrabold mt-2">
                  {dynamicUnitTitle}
                </h1>
                <p className="text-slate-300 dark:text-slate-200 text-xs mt-1">
                  {unit.description || (language === "ar" ? "أتقن الكتابة المقنعة والتقنيات" : "Master persuasive writing and rhetorical techniques")}
                </p>
                <div className="text-xs text-slate-400 dark:text-muted-foreground mt-4 flex items-center gap-2">
                  <span>{levelName}</span>
                  <span>•</span>
                  <span>{language === "ar" ? "وحدة" : "Unit"} {unitNumber}</span>
                  <span>•</span>
                  <span>{videosCount} {language === "ar" ? "دروس" : "Lessons"}</span>
                </div>
              </div>
              {/* Right Side - 3D Illustration Graphic Layout */}
              <div className="hidden md:flex relative items-center justify-center w-72 h-44 pr-4">
                <div className="absolute w-48 h-48 bg-blue-500/30 rounded-full blur-3xl -z-0 pointer-events-none animate-pulse" />
                <div className="absolute w-56 h-28 border border-blue-400/20 rounded-full rotate-[-12deg] pointer-events-none" />
                <div className="absolute left-2 top-6 w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 p-0.5 shadow-lg dark:shadow-none shadow-blue-900/50 flex items-center justify-center text-white text-sm z-10 animate-bounce [animation-duration:3s]">
                  💬
                </div>
                <div className="relative z-10 flex flex-col items-center justify-center filter drop-shadow-[0_15px_25px_rgba(147,51,234,0.35)] hover:scale-105 transition-transform duration-300">
                  <div className="text-7xl select-none leading-none relative">
                    📖
                    <span className="absolute -top-3 right-0 text-5xl transform rotate-12 filter drop-shadow-md">
                      🪶
                    </span>
                  </div>
                  <div className="w-36 h-4 bg-gradient-to-r from-blue-500/0 via-blue-400/40 to-blue-500/0 rounded-full blur-sm mt-1" />
                </div>
                <div className="absolute right-2 top-8 w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-500 to-cyan-400 p-0.5 shadow-lg dark:shadow-none shadow-cyan-900/50 flex items-center justify-center text-white text-sm z-10 animate-bounce [animation-duration:4s]">
                  🎯
                </div>
              </div>
            </div>
          </div>
        </motion.section>
      )}

      {/* Admin Toolbar */}
      {isAdmin && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="flex flex-wrap items-center gap-3 mb-6"
        >
          <button
            onClick={() => setShowAddVideo(true)}
            className="flex items-center gap-2 bg-blue-50 dark:bg-blue-500/10 hover:bg-blue-100 dark:hover:bg-blue-500/15 text-blue-700 dark:text-blue-400 font-bold text-xs px-5 py-2.5 rounded-2xl border border-blue-200/80 dark:border-blue-500/80 transition-all shadow-2xs cursor-pointer"
          >
            <span className="text-sm">🎥</span> {language === "ar" ? "ضيف فيديو" : "Add Video"}
          </button>
          <button
            onClick={() => setShowAddFile(true)}
            className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-bold text-xs px-5 py-2.5 rounded-2xl border border-emerald-200/80 dark:border-emerald-500/80 transition-all shadow-2xs cursor-pointer"
          >
            <span className="text-sm">📄</span> {language === "ar" ? "ضيف ملف" : "Add File"}
          </button>
          <button
            onClick={() => setShowAddQuiz(true)}
            className="flex items-center gap-2 bg-amber-50 dark:bg-amber-500/10 hover:bg-amber-100 dark:hover:bg-amber-500/15 text-amber-700 dark:text-amber-400 font-bold text-xs px-5 py-2.5 rounded-2xl border border-amber-200/80 dark:border-amber-500/80 transition-all shadow-2xs cursor-pointer"
          >
            <span className="text-sm">🏆</span> {language === "ar" ? "ضيف اختبار" : "Add Quiz"}
          </button>
        </motion.div>
      )}

      {/* Tabs */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2 }}
        className="bg-muted/90 border border-border/70 p-1.5 rounded-2xl flex items-center mb-6"
      >
        {tabConfig.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 py-2 px-6 text-xs font-semibold transition-all rounded-xl ${
              activeTab === tab.key
                ? "bg-[#1E1B4B] text-white shadow-md"
                : "text-muted-foreground hover:text-slate-800 dark:hover:text-foreground"
            }`}
          >
            {tab.icon}
            {tab.label}
            {tab.count > 0 && (
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                  activeTab === tab.key
                    ? "bg-blue-500/30 text-blue-200 dark:text-blue-300"
                    : "bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-muted-foreground"
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </motion.div>

      {/* Smart Insight & Progress Card */}
      <SmartInsightCard
        unitTitle={dynamicUnitTitle}
        videoCount={filtered.videos.length}
        quizCount={filtered.quizzes.length}
        unitProgress={unitProgress}
      />

      {/* Tab Content */}
      <div className="space-y-6">
        {/* VIDEOS */}
        {activeTab === "videos" && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="grid gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
          >
            {filtered.videos.length ? (
              filtered.videos.map((v) => (
                <CursorSpotlight key={v.id}>
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    whileHover={{ scale: 1.02, transition: { type: "spring", stiffness: 400, damping: 25 } }}
                    className="bg-zinc-900/40 backdrop-blur border border-zinc-800/50 rounded-2xl overflow-hidden group hover:border-blue-500/50 hover:shadow-[0_0_30px_rgba(59,130,246,0.15)] transition-all duration-300"
                  >
                  {renderVideo(v)}
                  {/* Card Info */}
                  <div className="p-6">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <Video className="w-4 h-4 text-blue-400 dark:text-blue-300 shrink-0" />
                        <h3 className="text-base font-bold text-white leading-snug group-hover:text-blue-300 dark:group-hover:text-blue-300 transition-colors">
                          {v.title}
                        </h3>
                      </div>
                      <span className="inline-block bg-blue-500/10 text-blue-400 dark:text-blue-300 text-xs px-2 py-0.5 rounded-full border border-blue-500/20 font-medium shrink-0">
                        {language === "ar" ? "فيديو" : "Video"}
                      </span>
                    </div>
                    {v.description && v.description !== "No description provided" && (
                      <p className="text-zinc-400 dark:text-muted-foreground text-sm leading-relaxed line-clamp-2">{v.description}</p>
                    )}
                    {isAdmin && (
                      <div className="flex gap-2 mt-4 pt-3 border-t border-zinc-800/60">
                        <button className="flex-grow text-sm bg-zinc-800/80 text-zinc-300 dark:text-slate-200 py-2 px-3 rounded-lg hover:bg-zinc-700 transition border border-zinc-700/50">{language === "ar" ? "تعديل" : "Edit"}</button>
                        <button className="flex-grow text-sm bg-red-600/10 text-red-400 dark:text-red-300 py-2 px-3 rounded-lg hover:bg-red-600/20 transition border border-red-500/20">{language === "ar" ? "حذف" : "Delete"}</button>
                      </div>
                    )}
                  </div>
                </motion.div>
                </CursorSpotlight>
              ))
            ) : (
              <div className="col-span-full w-full bg-slate-50/50 dark:bg-muted/50 border-2 border-dashed border-blue-200/80 dark:border-blue-500/80 rounded-3xl p-12 flex flex-col items-center justify-center text-center space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-blue-100/80 dark:bg-blue-500/80 text-blue-600 dark:text-blue-400 flex items-center justify-center text-2xl shadow-inner">
                  🎥
                </div>
                <h4 className="text-base font-extrabold text-[#1E1B4B] dark:text-slate-100">
                  {language === "ar" ? "لسه ما رفع فيديوهات بعد" : "No videos uploaded yet"}
                </h4>
                <p className="text-xs text-muted-foreground font-medium max-w-sm">
                  {isAdmin
                    ? language === "ar"
                      ? "أضف أول فيديو للبدء."
                      : "Add the first video to get started."
                    : language === "ar"
                      ? "ترقب محتوى جديد قريب."
                      : "Check back soon for new content."}
                </p>
              </div>
            )}
          </motion.div>
        )}

        {/* FILES */}
        {activeTab === "files" && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="grid gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
          >
            {filtered.files.length ? (
              filtered.files.map((f) => (
                <CursorSpotlight key={f.id}>
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    whileHover={{ scale: 1.02, transition: { type: "spring", stiffness: 400, damping: 25 } }}
                    className="bg-zinc-900/40 backdrop-blur border border-zinc-800/50 rounded-2xl overflow-hidden group hover:border-emerald-500/50 hover:shadow-[0_0_30px_rgba(16,185,129,0.15)] transition-all duration-300"
                  >
                  {/* Icon Container */}
                  <div className="h-56 w-full bg-gradient-to-br from-zinc-900 to-zinc-800 relative flex items-center justify-center">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.08)_0%,transparent_70%)]" />
                    <div className="relative w-24 h-24 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center group-hover:scale-110 transition-transform duration-300 shadow-lg dark:shadow-none shadow-emerald-500/10">
                      <FileText className="w-12 h-12 text-emerald-400 dark:text-emerald-300" />
                    </div>
                  </div>
                  {/* Card Info */}
                  <div className="p-6">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-emerald-400 dark:text-emerald-300 shrink-0" />
                        <h3 className="text-base font-bold text-white leading-snug group-hover:text-emerald-300 dark:group-hover:text-emerald-300 transition-colors">
                          {f.title}
                        </h3>
                      </div>
                      <span className="inline-block bg-emerald-500/10 text-emerald-400 dark:text-emerald-300 text-xs px-2 py-0.5 rounded-full border border-emerald-500/20 font-medium shrink-0">
                        PDF
                      </span>
                    </div>
                    {f.description ? (
                      <p className="text-zinc-400 dark:text-muted-foreground text-sm leading-relaxed line-clamp-2">{f.description}</p>
                    ) : (
                      <p className="text-zinc-500 dark:text-muted-foreground text-sm italic">{language === "ar" ? "لسه ما تقديم وصف." : "No description provided."}</p>
                    )}
                    <div className="mt-4 pt-3 border-t border-zinc-800/60 flex flex-col gap-2">
                      <a
                        href={f.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 dark:text-emerald-300 hover:text-emerald-300 dark:hover:text-emerald-300 border border-emerald-500/20 hover:border-emerald-500/40 rounded-xl transition font-medium text-sm"
                      >
                        <Download className="w-4 h-4" />
                        {language === "ar" ? "تحميل الملف" : "Download File"}
                      </a>
                      {isAdmin && (
                        <div className="flex gap-2">
                          <button className="flex-grow text-sm bg-zinc-800/80 text-zinc-300 dark:text-slate-200 py-2 px-3 rounded-lg hover:bg-zinc-700 transition border border-zinc-700/50">{language === "ar" ? "تعديل" : "Edit"}</button>
                          <button className="flex-grow text-sm bg-red-600/10 text-red-400 dark:text-red-300 py-2 px-3 rounded-lg hover:bg-red-600/20 transition border border-red-500/20">{language === "ar" ? "حذف" : "Delete"}</button>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
                </CursorSpotlight>
              ))
            ) : (
              <div className="col-span-full w-full bg-slate-50/50 dark:bg-muted/50 border-2 border-dashed border-blue-200/80 dark:border-blue-500/80 rounded-3xl p-12 flex flex-col items-center justify-center text-center space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-blue-100/80 dark:bg-blue-500/80 text-blue-600 dark:text-blue-400 flex items-center justify-center text-2xl shadow-inner">
                  📄
                </div>
                <h4 className="text-base font-extrabold text-[#1E1B4B] dark:text-slate-100">
                  {language === "ar" ? "لسه ما رفع ملفات بعد" : "No files uploaded yet"}
                </h4>
                <p className="text-xs text-muted-foreground font-medium max-w-sm">
                  {isAdmin
                    ? language === "ar"
                      ? "أضف أول ملف للبدء."
                      : "Add the first file to get started."
                    : language === "ar"
                      ? "ترقب محتوى جديد قريب."
                      : "Check back soon for new content."}
                </p>
              </div>
            )}
          </motion.div>
        )}

        {/* QUIZZES */}
        {activeTab === "quizzes" && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="grid gap-6 [grid-template-columns:repeat(auto-fill,minmax(280px,1fr))]"
          >
            {filtered.quizzes.length ? (
              filtered.quizzes.map((q) => {
                const quizId = getQuizIdFromUrl(q.url);
                const meta = quizId ? quizMeta[quizId] : undefined;
                return (
                  <QuizCard
                    key={q.id}
                    item={q}
                    quizId={quizId}
                    meta={meta}
                    isAdmin={isAdmin}
                    isAr={language === "ar"}
                    onStart={(id) => navigate(`/quiz-exam/${id}`)}
                    onEditQuiz={() => navigate("/quizzes")}
                    onDeleteLink={async () => {
                      if (!window.confirm(language === "ar" ? `إزالة الاختبار "${q.title}" من الوحدة؟` : `Remove quiz "${q.title}" from this unit?`)) return;
                      const { error } = await supabase.from("content_items").delete().eq("id", q.id);
                      if (error) {
                        console.error("Error removing quiz link:", error);
                        window.alert(language === "ar" ? "فشل إزالة الاختبار." : "Failed to remove quiz.");
                        return;
                      }
                      fetchedContentRef.current = false;
                      fetchContent();
                    }}
                  />
                );
              })
            ) : (
              <div className="col-span-full w-full bg-slate-50/50 dark:bg-muted/50 border-2 border-dashed border-blue-200/80 dark:border-blue-500/80 rounded-3xl p-12 flex flex-col items-center justify-center text-center space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-blue-100/80 dark:bg-blue-500/80 text-blue-600 dark:text-blue-400 flex items-center justify-center text-2xl shadow-inner">
                  🏆
                </div>
                <h4 className="text-base font-extrabold text-[#1E1B4B] dark:text-slate-100">
                  {language === "ar" ? "لسه ما ربط اختبارات بعد" : "No quizzes linked yet"}
                </h4>
                <p className="text-xs text-muted-foreground font-medium max-w-sm">
                  {isAdmin
                    ? language === "ar"
                      ? "أضف أول اختبار للبدء."
                      : "Add the first quiz to get started."
                    : language === "ar"
                      ? "ترقب محتوى جديد قريب."
                      : "Check back soon for new content."}
                </p>
              </div>
            )}
          </motion.div>
        )}
      </div>

      {/* Add Form Modals */}
      {showAddVideo && (
        <AddVideoForm
          unitId={Number(unitId)}
          onClose={() => setShowAddVideo(false)}
          onSuccess={() => {
            fetchContent();
          }}
        />
      )}
      {showAddFile && (
        <AddFileForm
          unitId={Number(unitId)}
          onClose={() => setShowAddFile(false)}
          onSuccess={() => {
            fetchContent();
          }}
        />
      )}
      {showAddQuiz && (
        <AddQuizForm
          unitId={Number(unitId)}
          onClose={() => setShowAddQuiz(false)}
          onSuccess={() => {
            fetchContent();
          }}
        />
      )}
    </div>
  );
}
