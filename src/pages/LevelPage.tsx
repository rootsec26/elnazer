import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { getUnitsByGrade } from "../lib/supabase/queries";
import { motion } from "framer-motion";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { parseRouteId, buildRouteId } from "../../constants/systems";
import AddUnitForm from "../components/admin/AddUnitForm";
import ManageUnitContent from "../components/admin/ManageUnitContent";
import { SmartInsightCard } from "../components/SmartInsightCard";
import { UnitCard } from "../components/UnitCard";

interface LevelInfo {
  badge?: string;
  title: string;
  subtitle: string;
  description: string;
}

const LEVEL_DATA_MAP: Record<string, { badge: string; title: string; subtitle: string; description: string }> = {
  "1": {
    badge: "1ST SECONDARY",
    title: "1st Secondary",
    subtitle: "First Year of Secondary School",
    description:
      "Build a solid foundation in English grammar, vocabulary, and basic composition.",
  },
  "2": {
    badge: "2ND SECONDARY",
    title: "2nd Secondary",
    subtitle: "Second Year of Secondary School",
    description:
      "Expand your language skills with intermediate grammar, reading comprehension, and writing.",
  },
  "3": {
    badge: "3RD SECONDARY",
    title: "3rd Secondary",
    subtitle: "Third Year of Secondary School (Thanawya)",
    description:
      "Master English with advanced composition, literary analysis, and exam preparation strategies.",
  },
};

const ARABIC_LEVEL_DATA_MAP: Record<string, { badge: string; title: string; subtitle: string; description: string }> = {
  "1": {
    badge: "أولى ثانوي",
    title: "أولى ثانوي",
    subtitle: "السنة الأولى من المرحلة الثانوية",
    description:
      "ابنِ أساساً قوياً في قواعد اللغة الإنجليزية والمفردات والتركيب الأساسي.",
  },
  "2": {
    badge: "ثانية ثانوي",
    title: "ثانية ثانوي",
    subtitle: "السنة الثانية من المرحلة الثانوية",
    description:
      "وسّع مهاراتك اللغوية مع القواعد المتوسطة وفهم القراءة والكتابة.",
  },
  "3": {
    badge: "ثالثة ثانوي",
    title: "ثالثة ثانوي",
    subtitle: "السنة الثالثة من المرحلة الثانوية (الثانوية العامة)",
    description:
      "أتقن الإنجليزية مع الكتابة المتقدمة والتحليل الأدبي واستراتيجيات التحضير للامتحان.",
  },
};

const LEVEL_CONFIG: Record<string, { name: string; gradeId: string }> = {
  "1": { name: "1st Secondary", gradeId: "79adb234-73ec-49cc-9e10-11c252c117a4" },
  "2": { name: "2nd Secondary", gradeId: "79adb234-73ec-49cc-9e10-11c252c117a4" },
  "3": { name: "3rd Secondary", gradeId: "79adb234-73ec-49cc-9e10-11c252c117a4" },
};

const SECONDARY_LEVELS: Record<string, LevelInfo> = {
  "1st Secondary": {
    badge: "1ST SECONDARY",
    title: "1st Secondary",
    subtitle: "First Year of Secondary School",
    description:
      "Begin your English journey with foundational grammar, vocabulary, and basic communication skills.",
  },
  "2nd Secondary": {
    badge: "2ND SECONDARY",
    title: "2nd Secondary",
    subtitle: "Second Year of Secondary School",
    description:
      "Advance your skills with literature appreciation, complex grammatical structures, and expanded vocabulary.",
  },
  "3rd Secondary": {
    badge: "3RD SECONDARY",
    title: "3rd Secondary",
    subtitle: "Third Year of Secondary School (Thanawya)",
    description:
      "Master English with advanced composition, literary analysis, and exam preparation strategies.",
  },
};

export default function LevelPage() {
  const { levelId } = useParams<{ levelId: string }>();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const { language, t, dir } = useLanguage();
  const [units, setUnits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddUnit, setShowAddUnit] = useState(false);

  // Parse composite route ID (e.g., "azhari-2", "general-1") or legacy ID ("1", "2", "3")
  const parsedRoute = levelId ? parseRouteId(levelId) : null;
  const systemId = parsedRoute?.systemId || "general";
  const gradeId = parsedRoute?.gradeId || "1";
  const isLegacyRoute = !parsedRoute; // "1", "2", "3" without dash

  // If legacy route, convert to general system
  const effectiveSystemId = isLegacyRoute ? "general" : systemId;
  const effectiveGradeId = isLegacyRoute ? levelId! : gradeId;

  // Build display route ID for navigation/back button
  const displayRouteId = buildRouteId(effectiveSystemId, effectiveGradeId);

const currentLevelMeta = levelInfo || LEVEL_DATA_MAP[effectiveGradeId] || {
    badge: `LEVEL ${effectiveGradeId}`,
    title: `Grade ${effectiveGradeId}`,
    subtitle: `Grade ${effectiveGradeId} Curriculum`,
    description: "Explore curriculum units and study materials.",
  };

  const currentLevelDisplayMeta =
    language === "ar" && levelId && ARABIC_LEVEL_DATA_MAP[effectiveGradeId]
      ? ARABIC_LEVEL_DATA_MAP[effectiveGradeId]
      : language === "ar"
        ? {
            badge: `المستوى ${effectiveGradeId}`,
            title: `المستوى ${effectiveGradeId}`,
            subtitle: `منهج الصف ${effectiveGradeId}`,
            description: "استكشف وحدات المنهج والمواد الدراسية.",
          }
        : currentLevelMeta;

  const fetchUnits = useCallback(async () => {
    if (!effectiveSystemId) return;
    const levelName = getContentLevel(effectiveSystemId, effectiveGradeId as "1" | "2" | "3");

    // Preferred path: getUnitsByGrade returns each unit augmented with dynamic
    // content counts (videos_count, files_count, quizzes_count) keyed on unit_id.
    try {
      const unitsWithContent = await getUnitsByGrade(levelName);
      if (unitsWithContent && unitsWithContent.length > 0) {
        setUnits(unitsWithContent);
        setLoading(false);
        return;
      }
    } catch (error) {
      console.error("Error fetching units with content counts:", error);
    }

    // Fallback path: plain units fetch (counts will be 0 but page still works
    // even if the aggregate helpers hit RLS/connectivity issues).
    const { data, error } = await supabase
      .from("units")
      .select("*")
      .eq("secondary_level", levelName)
      .eq("system", effectiveSystemId);
    if (error) {
      console.error("Error fetching units:", error);
    } else {
      setUnits(data || []);
    }
    setLoading(false);
  }, [effectiveSystemId, effectiveGradeId]);

  useEffect(() => {
    fetchUnits();
  }, [fetchUnits]);

  // Auto-refetch when the tab regains focus so counts update after adding or
  // linking content in the unit page without requiring a manual page reload.
  useEffect(() => {
    const handleFocus = () => fetchUnits();
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [fetchUnits]);

  if (!currentLevelMeta) {
    return (
      <div className="w-full min-h-screen bg-[#FAF8F5] flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-[#1E1B4B] mb-4">{language === "ar" ? "مستوى غير صالح" : "Invalid Level"}</h1>
          <p className="text-slate-500 mb-6">{language === "ar" ? "المستوى المطلوب غير موجود." : "The requested level does not exist."}</p>
          <button
            onClick={() => navigate("/")}
            className="px-6 py-3 bg-gradient-to-r from-violet-600 to-indigo-600 text-white rounded-xl hover:from-violet-700 hover:to-indigo-700 transition-all"
          >
            {language === "ar" ? "العودة للرئيسية" : "Return to Home"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen bg-[#FAF8F5]">
      <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Hero Banner */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative w-full rounded-3xl bg-white border border-purple-100/80 p-8 md:p-10 shadow-xl shadow-purple-900/5 overflow-hidden mb-8"
      >
        <div className="absolute -top-10 -right-10 w-80 h-80 bg-purple-200/40 rounded-full blur-3xl pointer-events-none" />

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center relative z-10">
          <div className="md:col-span-8 space-y-4">
            <button
              onClick={() => navigate("/")}
              className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-purple-700 transition-colors bg-slate-100 px-3.5 py-1.5 rounded-full"
            >
              ← {language === "ar" ? "العودة للرئيسية" : "Back to Home"}
            </button>

            <div className="flex items-start gap-5 pt-2">
              <div className="w-20 h-20 rounded-full bg-gradient-to-b from-purple-50 to-purple-100 border border-purple-200/60 flex items-center justify-center text-4xl shadow-inner shrink-0">
                🎓
              </div>

              <div className="space-y-1.5">
                <span className="inline-block bg-purple-100 text-purple-700 text-[10px] font-extrabold uppercase px-3 py-0.5 rounded-full tracking-wider">
                  ✦ {currentLevelDisplayMeta.badge || currentLevelDisplayMeta.title}
                </span>
                <h1 className="text-3xl md:text-4xl font-extrabold text-[#1E1B4B] tracking-tight">
                  {currentLevelDisplayMeta.title}
                </h1>
                <p className="text-xs text-slate-400 font-semibold">
                  {currentLevelDisplayMeta.subtitle}
                </p>
                <div className="w-12 h-1 bg-gradient-to-r from-purple-500 to-amber-400 rounded-full my-2" />
              </div>
            </div>

            <p className="text-xs md:text-sm text-slate-600 max-w-xl leading-relaxed pt-1 font-medium">
              {currentLevelDisplayMeta.description}
            </p>
          </div>

          <div className="md:col-span-4 flex justify-center md:justify-end relative">
            <div className="relative w-52 h-52 flex items-center justify-center">
              <div className="absolute inset-0 bg-purple-200/50 rounded-full blur-2xl" />
              <div className="relative z-10 text-center text-7xl drop-shadow-xl">
                📖🪶
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Toolbar */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="flex items-center justify-between gap-4 mb-6 px-1"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-700 border border-purple-200/60 flex items-center justify-center text-lg font-bold">
            📖
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-[#1E1B4B]">{language === "ar" ? "الوحدات" : "Units"}</h2>
            <p className="text-xs text-slate-400 font-medium">{units.length} {units.length === 1 ? (language === "ar" ? "وحدة متاحة" : "unit available") : (language === "ar" ? "وحدات متاحة" : "units available")}</p>
          </div>
        </div>

        {isAdmin && (
          <button
            onClick={() => setShowAddUnit(true)}
            className="flex items-center gap-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white font-bold text-xs px-5 py-2.5 rounded-2xl shadow-md shadow-purple-500/20 transition-all"
          >
            <span className="text-base leading-none">+</span> {language === "ar" ? "إضافة وحدة" : "Add Unit"}
          </button>
        )}
      </motion.div>

      {/* Units List */}
      {loading ? (
        <div className="space-y-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-40 rounded-3xl bg-white border border-purple-100/80 animate-pulse" />
          ))}
        </div>
      ) : units?.filter((unit) => unit?.id).length > 0 ? (
        <div className="space-y-6">
          {units
            ?.filter((unit) => unit?.id)
            .map((unit, index) => (
              <UnitCard
                key={unit.id}
                unit={{
                  id: unit.id,
                  unit_number: index + 1,
                  title: unit.title ?? unit.unit_name ?? unit.name,
                  unit_name: unit.unit_name,
                  description: unit.description,
                  status: language === "ar" ? "لم يبدأ" : "Not Started",
                  videos_count: unit.videos_count ?? 0,
                  booklets_count: unit.files_count ?? unit.file_count ?? 0,
                  quizzes_count: unit.quizzes_count ?? 0,
                  est_time: "-",
                }}
                index={index}
                levelId={levelId}
              />
            ))}
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="flex flex-col items-center justify-center py-20 rounded-3xl bg-white border border-purple-100/80 border-dashed"
        >
          <div className="w-20 h-20 rounded-2xl bg-purple-100 border border-purple-200/60 flex items-center justify-center mb-4">
            <span className="text-3xl">📖</span>
          </div>
          <p className="text-[#1E1B4B] text-center mb-2 font-bold">{language === "ar" ? "لا توجد وحدات متاحة بعد." : "No units available yet."}</p>
          <p className="text-slate-500 text-sm text-center">
            {isAdmin
              ? language === "ar"
                ? 'انقر على "+ إضافة وحدة" لإنشاء أول وحدة.'
                : 'Click "+ Add Unit" to create the first one.'
              : language === "ar"
                ? "ترقب محتوى جديد قريباً."
                : "Check back soon for new content."}
          </p>
        </motion.div>
      )}

      {/* Smart Insight Card */}
      <SmartInsightCard
        unitTitle={currentLevelDisplayMeta.title}
        videoCount={units.reduce((sum, u) => sum + (u.videos_count || u.video_count || 0), 0)}
        quizCount={units.reduce((sum, u) => sum + (u.quizzes_count || u.quiz_count || 0), 0)}
      />

      {/* Add Unit Modal */}
      {showAddUnit && (
        <AddUnitForm
          levelId={parseInt(levelId || "3", 10)}
          onClose={() => setShowAddUnit(false)}
          onSuccess={(newUnit) => setUnits([...units, newUnit])}
        />
      )}

      {/* Admin Content Manager */}
      {isAdmin && <ManageUnitContent levelId={parseInt(levelId || "3", 10)} />}

      {/* Announcements Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.3 }}
        className="bg-white border border-purple-100/80 rounded-3xl p-8 shadow-lg shadow-purple-900/5"
      >
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-xl bg-purple-100 border border-purple-200/60 flex items-center justify-center">
            <span className="text-sm">📢</span>
          </div>
          <div>
            <h3 className="text-lg font-bold text-[#1E1B4B]">{language === "ar" ? "الإعلانات والتحديثات" : "Announcements & Updates"}</h3>
            <p className="text-xs text-slate-400 font-medium">{language === "ar" ? "ابقَ على اطلاع بالمحتوى الجديد" : "Stay informed about new content"}</p>
          </div>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">
          {language === "ar"
            ? `ترقب رفع محتوى جديد وإعلانات مهمة لـ ${currentLevelDisplayMeta.title}.`
            : `Stay tuned for new content uploads and important announcements for ${currentLevelDisplayMeta.title}.`}
        </p>
      </motion.div>
    </main>
    </div>
  );
}