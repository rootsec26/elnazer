import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { motion } from "framer-motion";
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
} from "lucide-react";
import AddVideoForm from "../components/AddVideoForm";
import AddFileForm from "../components/AddFileForm";
import AddQuizForm from "../components/AddQuizForm";
import { CursorSpotlight } from "../components/CursorSpotlight";
import { SmartInsightCard } from "../components/SmartInsightCard";

interface ContentItem {
  id: string;
  title: string;
  type: "video" | "file" | "quiz";
  url?: string;
  file_path?: string;
  description?: string;
}

export default function AdminCoursePage() {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const { language, t, dir } = useLanguage();

  const [course, setCourse] = useState<any>(null);
  const [contentItems, setContentItems] = useState<ContentItem[]>([]);
  const [activeTab, setActiveTab] = useState<"videos" | "files" | "quizzes">("videos");
  const [showAddVideo, setShowAddVideo] = useState(false);
  const [showAddFile, setShowAddFile] = useState(false);
  const [showAddQuiz, setShowAddQuiz] = useState(false);

  useEffect(() => {
    if (!courseId) return;
    const fetchCourse = async () => {
      const { data, error } = await supabase
        .from("courses")
        .select("*")
        .eq("id", courseId)
        .single();
      if (!error) setCourse(data);
    };
    fetchCourse();
  }, [courseId]);

  const fetchContent = async () => {
    if (!courseId) return;

    const contentItemsList: ContentItem[] = [];

    // Fetch videos from course_videos
    const { data: videosData } = await supabase
      .from("course_videos")
      .select("id, title, description, video_url")
      .eq("course_id", courseId);

    if (videosData) {
      videosData.forEach((v: any) => {
        contentItemsList.push({
          id: v.id,
          title: v.title,
          type: "video",
          url: v.video_url,
          description: v.description,
        });
      });
    }

    // Fetch files from course_files
    const { data: filesData } = await supabase
      .from("course_files")
      .select("id, title, description, file_url")
      .eq("course_id", courseId);

    if (filesData) {
      filesData.forEach((f: any) => {
        contentItemsList.push({
          id: f.id,
          title: f.title,
          type: "file",
          url: f.file_url,
          description: f.description,
        });
      });
    }

    // Fetch quizzes from quizzes table
    const { data: quizzesData } = await supabase
      .from("quizzes")
      .select("id, title, description")
      .eq("course_id", courseId);

    if (quizzesData) {
      quizzesData.forEach((q: any) => {
        contentItemsList.push({
          id: q.id,
          title: q.title,
          type: "quiz",
          description: q.description,
        });
      });
    }

    setContentItems(contentItemsList);
  };

  useEffect(() => {
    fetchContent();
  }, [courseId]);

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
      {course && (
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-2xl border border-zinc-800/50 bg-zinc-900/40 backdrop-blur-xl"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-zinc-900 via-zinc-950 to-black" />
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-600" />
          <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl translate-y-1/2 -translate-x-1/4" />

          <div className="relative z-10 p-8">
            <button
              onClick={() => navigate(`/admin?tab=courses`)}
              className="flex items-center gap-2 text-sm text-zinc-500 hover:text-amber-400 transition-colors mb-6 group"
            >
              <ArrowRight className="w-4 h-4 rotate-180 group-hover:-translate-x-1 transition-transform" />
              {language === "ar" ? "العودة إلى الكورسات" : "Back to Courses"}
            </button>

            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500/20 to-amber-500/5 border border-amber-500/30 flex items-center justify-center shadow-lg dark:shadow-none shadow-amber-500/10 shrink-0">
                <Layers className="w-7 h-7 text-amber-400" />
              </div>
              <div>
                <h1 className="text-3xl sm:text-4xl font-bold text-white">{course.title}</h1>
                {course.description && (
                  <p className="mt-1 text-zinc-400 text-sm">{course.description}</p>
                )}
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
          className="flex flex-wrap gap-3"
        >
          <button
            onClick={() => setShowAddVideo(true)}
            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-sky-500 text-white font-medium rounded-xl shadow-md dark:shadow-none shadow-blue-500/20 hover:scale-105 hover:shadow-lg dark:hover:shadow-none hover:shadow-blue-500/30 transition-all text-sm"
          >
            <Video className="w-4 h-4" />
            {language === "ar" ? "إضافة فيديو" : "Add Video"}
          </button>
          <button
            onClick={() => setShowAddFile(true)}
            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-500 text-white font-medium rounded-xl shadow-md dark:shadow-none shadow-emerald-500/20 hover:scale-105 hover:shadow-lg dark:hover:shadow-none hover:shadow-emerald-500/30 transition-all text-sm"
          >
            <FileText className="w-4 h-4" />
            {language === "ar" ? "إضافة ملف" : "Add File"}
          </button>
          <button
            onClick={() => setShowAddQuiz(true)}
            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-amber-600 to-orange-500 text-white font-medium rounded-xl shadow-md dark:shadow-none shadow-amber-500/20 hover:scale-105 hover:shadow-lg dark:hover:shadow-none hover:shadow-amber-500/30 transition-all text-sm"
          >
            <Award className="w-4 h-4" />
            {language === "ar" ? "إضافة اختبار" : "Add Quiz"}
          </button>
        </motion.div>
      )}

      {/* Tabs */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2 }}
        className="flex gap-1 bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 rounded-xl p-1"
      >
        {tabConfig.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-300 ${
              activeTab === tab.key
                ? "bg-zinc-800/80 text-white border border-zinc-700/60 shadow-lg"
                : "text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/30"
            }`}
          >
            {tab.icon}
            {tab.label}
            {tab.count > 0 && (
              <span
                className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                  activeTab === tab.key
                    ? "bg-amber-500/15 text-amber-400 border border-amber-500/20"
                    : "bg-zinc-800 text-zinc-500"
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </motion.div>

      {/* Smart Insight Card */}
      <SmartInsightCard
        unitTitle={course?.title}
        videoCount={filtered.videos.length}
        quizCount={filtered.quizzes.length}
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
                    className="bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 rounded-2xl overflow-hidden group hover:border-blue-500/50 hover:shadow-[0_0_30px_rgba(59,130,246,0.15)] transition-all duration-300"
                  >
                  {renderVideo(v)}
                  {/* Card Info */}
                  <div className="p-6">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <Video className="w-4 h-4 text-blue-400 shrink-0" />
                        <h3 className="text-base font-bold text-white leading-snug group-hover:text-blue-300 transition-colors">
                          {v.title}
                        </h3>
                      </div>
                      <span className="inline-block bg-blue-500/10 text-blue-400 text-xs px-2 py-0.5 rounded-full border border-blue-500/20 font-medium shrink-0">
                        {language === "ar" ? "فيديو" : "Video"}
                      </span>
                    </div>
                    {v.description && v.description !== "No description provided" && (
                      <p className="text-zinc-400 text-sm leading-relaxed line-clamp-2">{v.description}</p>
                    )}
                    {isAdmin && (
                      <div className="flex gap-2 mt-4 pt-3 border-t border-zinc-800/60">
                        <button className="flex-grow text-sm bg-zinc-800/80 text-zinc-300 py-2 px-3 rounded-lg hover:bg-zinc-700 transition border border-zinc-700/50">{language === "ar" ? "تعديل" : "Edit"}</button>
                        <button className="flex-grow text-sm bg-red-600/10 text-red-400 py-2 px-3 rounded-lg hover:bg-red-600/20 transition border border-red-500/20">{language === "ar" ? "حذف" : "Delete"}</button>
                      </div>
                    )}
                  </div>
                </motion.div>
                </CursorSpotlight>
              ))
            ) : (
              <div className="col-span-full flex flex-col items-center justify-center py-20 rounded-2xl bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 border-dashed">
                <div className="w-20 h-20 rounded-2xl bg-blue-500/5 border border-blue-500/10 flex items-center justify-center mb-4">
                  <Video className="w-10 h-10 text-blue-500/30" />
                </div>
                <p className="text-zinc-400 text-center font-medium">{language === "ar" ? "لم يتم رفع أي فيديوهات بعد." : "No videos uploaded yet."}</p>
                <p className="text-zinc-500 text-sm text-center mt-1">
                  {isAdmin ? (language === "ar" ? "أضف أول فيديو للبدء." : "Add the first video to get started.") : (language === "ar" ? "تحقق لاحقاً لمحتوى جديد." : "Check back soon for new content.")}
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
                    className="bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 rounded-2xl overflow-hidden group hover:border-emerald-500/50 hover:shadow-[0_0_30px_rgba(16,185,129,0.15)] transition-all duration-300"
                  >
                  {/* Icon Container */}
                  <div className="h-56 w-full bg-gradient-to-br from-zinc-900 to-zinc-800 relative flex items-center justify-center">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.08)_0%,transparent_70%)]" />
                    <div className="relative w-24 h-24 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center group-hover:scale-110 transition-transform duration-300 shadow-lg dark:shadow-none shadow-emerald-500/10">
                      <FileText className="w-12 h-12 text-emerald-400" />
                    </div>
                  </div>
                  {/* Card Info */}
                  <div className="p-6">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
                        <h3 className="text-base font-bold text-white leading-snug group-hover:text-emerald-300 transition-colors">
                          {f.title}
                        </h3>
                      </div>
                      <span className="inline-block bg-emerald-500/10 text-emerald-400 text-xs px-2 py-0.5 rounded-full border border-emerald-500/20 font-medium shrink-0">
                        PDF
                      </span>
                    </div>
                    {f.description ? (
                      <p className="text-zinc-400 text-sm leading-relaxed line-clamp-2">{f.description}</p>
                    ) : (
                      <p className="text-zinc-500 text-sm italic">{language === "ar" ? "لم يتم تقديم وصف." : "No description provided."}</p>
                    )}
                    <div className="mt-4 pt-3 border-t border-zinc-800/60 flex flex-col gap-2">
                      <a
                        href={f.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 hover:text-emerald-300 border border-emerald-500/20 hover:border-emerald-500/40 rounded-xl transition font-medium text-sm"
                      >
                        <Download className="w-4 h-4" />
                        {language === "ar" ? "تحميل الملف" : "Download File"}
                      </a>
                      {isAdmin && (
                        <div className="flex gap-2">
                          <button className="flex-grow text-sm bg-zinc-800/80 text-zinc-300 py-2 px-3 rounded-lg hover:bg-zinc-700 transition border border-zinc-700/50">{language === "ar" ? "تعديل" : "Edit"}</button>
                          <button className="flex-grow text-sm bg-red-600/10 text-red-400 py-2 px-3 rounded-lg hover:bg-red-600/20 transition border border-red-500/20">{language === "ar" ? "حذف" : "Delete"}</button>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
                </CursorSpotlight>
              ))
            ) : (
              <div className="col-span-full flex flex-col items-center justify-center py-20 rounded-2xl bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 border-dashed">
                <div className="w-20 h-20 rounded-2xl bg-emerald-500/5 border border-emerald-500/10 flex items-center justify-center mb-4">
                  <FileText className="w-10 h-10 text-emerald-500/30" />
                </div>
                <p className="text-zinc-400 text-center font-medium">{language === "ar" ? "لم يتم رفع أي ملفات بعد." : "No files uploaded yet."}</p>
                <p className="text-zinc-500 text-sm text-center mt-1">
                  {isAdmin ? (language === "ar" ? "أضف أول ملف للبدء." : "Add the first file to get started.") : (language === "ar" ? "تحقق لاحقاً لمحتوى جديد." : "Check back soon for new content.")}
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
            className="grid gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
          >
            {filtered.quizzes.length ? (
              filtered.quizzes.map((q) => (
                <CursorSpotlight key={q.id}>
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    whileHover={{ scale: 1.02, transition: { type: "spring", stiffness: 400, damping: 25 } }}
                    className="bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 rounded-2xl overflow-hidden group hover:border-amber-500/50 hover:shadow-[0_0_30px_rgba(245,158,11,0.15)] transition-all duration-300"
                  >
                  {/* Icon Container */}
                  <div className="h-40 w-full bg-gradient-to-br from-amber-500/10 to-transparent relative flex items-center justify-center">
                    <div className="w-20 h-20 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center group-hover:scale-110 transition-transform duration-300 shadow-lg dark:shadow-none shadow-amber-500/10">
                      <Award className="w-10 h-10 text-amber-400" />
                    </div>
                  </div>
                  {/* Card Info */}
                  <div className="p-6">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="text-base font-bold text-white leading-snug group-hover:text-amber-300 transition-colors">
                        {q.title}
                      </h3>
                      <span className="shrink-0 inline-block bg-amber-500/10 text-amber-400 text-xs px-2 py-0.5 rounded-full border border-amber-500/20 font-medium">
                        Quiz
                      </span>
                    </div>
                    {q.description && q.description !== "No description provided" && (
                      <p className="text-zinc-400 text-sm leading-relaxed line-clamp-2">{q.description}</p>
                    )}
                    <div className="mt-4 pt-3 border-t border-zinc-800/60 flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          navigate(`/quiz-exam/${q.id}`);
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 text-black rounded-xl font-semibold text-sm shadow-lg dark:shadow-none shadow-amber-500/10 hover:opacity-95 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
                      >
                        <Play className="w-4 h-4" />
                        Start Quiz
                      </button>
                      {isAdmin && (
                        <div className="flex gap-2">
                          <button className="flex-1 text-sm bg-zinc-800/80 text-zinc-300 py-2 px-3 rounded-lg hover:bg-zinc-700 transition border border-zinc-700/50">Edit</button>
                          <button className="flex-1 text-sm bg-red-600/10 text-red-400 py-2 px-3 rounded-lg hover:bg-red-600/20 transition border border-red-500/20">Delete</button>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
                </CursorSpotlight>
              ))
            ) : (
              <div className="col-span-full flex flex-col items-center justify-center py-20 rounded-2xl bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 border-dashed">
                <div className="w-20 h-20 rounded-2xl bg-amber-500/5 border border-amber-500/10 flex items-center justify-center mb-4">
                  <Award className="w-10 h-10 text-amber-500/30" />
                </div>
                <p className="text-zinc-400 text-center font-medium">No quizzes linked yet.</p>
                <p className="text-zinc-500 text-sm text-center mt-1">
                  {isAdmin ? "Add the first quiz to get started." : "Check back soon for new content."}
                </p>
              </div>
            )}
          </motion.div>
        )}
      </div>

      {/* Add Form Modals */}
      {showAddVideo && (
        <AddVideoForm
          unitId={0}
          courseId={courseId}
          onClose={() => setShowAddVideo(false)}
          onSuccess={() => {
            fetchContent();
          }}
        />
      )}
      {showAddFile && (
        <AddFileForm
          unitId={0}
          courseId={courseId}
          onClose={() => setShowAddFile(false)}
          onSuccess={() => {
            fetchContent();
          }}
        />
      )}
      {showAddQuiz && (
        <AddQuizForm
          unitId={0}
          courseId={courseId}
          onClose={() => setShowAddQuiz(false)}
          onSuccess={() => {
            fetchContent();
          }}
        />
      )}
    </div>
  );
}
