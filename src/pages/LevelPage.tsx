import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { getUnitsByGrade } from "../lib/supabase/queries";
import { motion } from "framer-motion";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { parseRouteId, buildRouteId, getSystemLabels, getGradeLabels, getContentLevel } from "../constants/systems";
import { useAcademicSystems } from "../hooks/useAcademicSystems";
import AddUnitForm from "../components/admin/AddUnitForm";
import ManageUnitContent from "../components/admin/ManageUnitContent";
import { SmartInsightCard } from "../components/SmartInsightCard";
import { UnitCard } from "../components/UnitCard";

export default function LevelPage() {
  const { levelId } = useParams<{ levelId: string }>();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const { language, t, dir } = useLanguage();
  const [units, setUnits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddUnit, setShowAddUnit] = useState(false);
  const [editingUnit, setEditingUnit] = useState<any | null>(null);
  // Hydrates the dynamic-stage registry so /level/<slug> resolves on direct loads.
  useAcademicSystems();

  // Parse composite route ID (e.g., "azhari-2", "general-1"), a dynamic stage
  // slug ("final-review"), or legacy ID ("1", "2", "3")
  const parsedRoute = levelId ? parseRouteId(levelId) : null;
  const systemId = parsedRoute?.systemId || "general";
  const gradeId = parsedRoute?.gradeId || "1";
  const isLegacyRoute = !parsedRoute; // "1", "2", "3" without dash

  // If legacy route, convert to general system
  const effectiveSystemId = isLegacyRoute ? "general" : systemId;
  const effectiveGradeId = isLegacyRoute ? levelId! : gradeId;

  // Build display route ID for navigation/back button
  const displayRouteId = buildRouteId(effectiveSystemId, effectiveGradeId);

  const systemLabels = getSystemLabels(effectiveSystemId, language);
  const gradeLabels = getGradeLabels(effectiveGradeId as "1" | "2" | "3", effectiveSystemId, language);

  const currentLevelDisplayMeta = {
    badge: systemLabels.badge,
    title: gradeLabels.title,
    subtitle: gradeLabels.description,
    description: systemLabels.description,
  };

  useEffect(() => {
    document.title = `${currentLevelDisplayMeta.title} | ${language === "ar" ? "الناظر" : "Al-Nazir"}`;
  }, [currentLevelDisplayMeta.title, language]);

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
      .eq("secondary_level", levelName);
    if (error) {
      console.error("Error fetching units:", error);
    } else {
      const filtered = effectiveSystemId
        ? (data || []).filter((unit: any) => unit.system === effectiveSystemId)
        : data || [];
      setUnits(filtered);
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

  const handleEditUnit = (unit: any) => {
    setEditingUnit(unit);
    setShowAddUnit(true);
  };

  const handleDeleteUnit = async (unit: any) => {
    const title = unit.unit_name || unit.title || unit.name || "";
    if (!window.confirm(language === "ar" ? `حذف الوحدة "${title}"؟ لا يمكن التراجع.` : `Delete unit "${title}"? This cannot be undone.`)) return;
    const { error } = await supabase.from("units").delete().eq("id", unit.id);
    if (error) {
      console.error("Error deleting unit:", error);
      window.alert(language === "ar" ? "فشل حذف الوحدة." : "Failed to delete unit.");
      return;
    }
    fetchUnits();
  };

  return (
    <div className="w-full min-h-screen bg-[#FAF8F5] dark:bg-background">
      <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Hero Banner */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative w-full rounded-3xl bg-card border border-blue-100/80 p-8 md:p-10 shadow-xl dark:shadow-none shadow-blue-900/5 overflow-hidden mb-8"
      >
        <div className="absolute -top-10 -right-10 w-80 h-80 bg-blue-200/40 dark:bg-blue-500/40 rounded-full blur-3xl pointer-events-none" />

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center relative z-10">
          <div className="md:col-span-8 space-y-4">
            <button
              onClick={() => navigate("/")}
              className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-blue-700 dark:hover:text-blue-400 transition-colors bg-muted px-3.5 py-1.5 rounded-full"
            >
              ← {language === "ar" ? "ارجع للرئيسية" : "Back to Home"}
            </button>

            <div className="flex items-start gap-5 pt-2">
              <div className="w-20 h-20 rounded-full bg-gradient-to-b from-blue-50 dark:from-blue-500/10 to-blue-100 dark:to-blue-500/15 border border-blue-200/60 dark:border-blue-500/60 flex items-center justify-center text-4xl shadow-inner shrink-0">
                🎓
              </div>

              <div className="space-y-1.5">
                <span className="inline-block bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-400 text-[10px] font-extrabold uppercase px-3 py-0.5 rounded-full tracking-wider">
                  ✦ {currentLevelDisplayMeta.badge || currentLevelDisplayMeta.title}
                </span>
                <h1 className="text-3xl md:text-4xl font-extrabold text-[#1E1B4B] dark:text-slate-100 tracking-tight">
                  {currentLevelDisplayMeta.title}
                </h1>
                <p className="text-xs text-slate-400 dark:text-muted-foreground font-semibold">
                  {currentLevelDisplayMeta.subtitle}
                </p>
                <div className="w-12 h-1 bg-gradient-to-r from-blue-500 to-amber-400 rounded-full my-2" />
              </div>
            </div>

            <p className="text-xs md:text-sm text-slate-600 dark:text-muted-foreground max-w-xl leading-relaxed pt-1 font-medium">
              {currentLevelDisplayMeta.description}
            </p>
          </div>

          <div className="md:col-span-4 flex justify-center md:justify-end relative">
            <div className="relative w-52 h-52 flex items-center justify-center">
              <div className="absolute inset-0 bg-blue-200/50 dark:bg-blue-500/50 rounded-full blur-2xl" />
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
          <div className="w-10 h-10 rounded-2xl bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-400 border border-blue-200/60 dark:border-blue-500/60 flex items-center justify-center text-lg font-bold">
            📖
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-[#1E1B4B] dark:text-slate-100">{language === "ar" ? "الوحدات" : "Units"}</h2>
            <p className="text-xs text-slate-400 dark:text-muted-foreground font-medium">{units.length} {units.length === 1 ? (language === "ar" ? "وحدة متاحة" : "unit available") : (language === "ar" ? "وحدات متاحة" : "units available")}</p>
          </div>
        </div>

        {isAdmin && (
          <button
            onClick={() => setShowAddUnit(true)}
            className="flex items-center gap-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white font-bold text-xs px-5 py-2.5 rounded-2xl shadow-md dark:shadow-none shadow-blue-500/20 transition-all"
          >
            <span className="text-base leading-none">+</span> {language === "ar" ? "ضيف وحدة" : "Add Unit"}
          </button>
        )}
      </motion.div>

      {/* Units List */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="rounded-3xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-[#0B1530] overflow-hidden animate-pulse">
              <div className="aspect-[16/10] bg-slate-200 dark:bg-white/[0.06]" />
              <div className="p-5 space-y-3">
                <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-white/[0.08]" />
                <div className="h-3 w-full rounded bg-slate-100 dark:bg-white/[0.05]" />
                <div className="h-3 w-4/5 rounded bg-slate-100 dark:bg-white/[0.05]" />
                <div className="h-9 w-full rounded-xl bg-slate-100 dark:bg-white/[0.06]" />
              </div>
            </div>
          ))}
        </div>
      ) : units?.filter((unit) => unit?.id).length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
          {units
            ?.filter((unit) => unit?.id)
            .map((unit, index) => (
              <UnitCard
                key={unit.id}
                unit={{
                  id: unit.id,
                  unit_number: unit.unit_number ?? index + 1,
                  title: unit.title ?? unit.unit_name ?? unit.name,
                  unit_name: unit.unit_name,
                  description: unit.description,
                  image_url: unit.image_url ?? null,
                  secondary_level: unit.secondary_level,
                  system: unit.system,
                  status: language === "ar" ? "لم يبدأ" : "Not Started",
                  videos_count: unit.videos_count ?? 0,
                  booklets_count: unit.files_count ?? unit.file_count ?? 0,
                  quizzes_count: unit.quizzes_count ?? 0,
                }}
                index={index}
                levelId={levelId}
                isAdmin={isAdmin}
                onEdit={handleEditUnit}
                onDelete={handleDeleteUnit}
              />
            ))}
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="flex flex-col items-center justify-center py-20 rounded-3xl bg-card border border-blue-100/80 border-dashed"
        >
          <div className="w-20 h-20 rounded-2xl bg-blue-100 dark:bg-blue-500/15 border border-blue-200/60 dark:border-blue-500/60 flex items-center justify-center mb-4">
            <span className="text-3xl">📖</span>
          </div>
          <p className="text-[#1E1B4B] dark:text-slate-100 text-center mb-2 font-bold">{language === "ar" ? "مفيش وحدات متاحة بعد." : "No units available yet."}</p>
          <p className="text-muted-foreground text-sm text-center">
            {isAdmin
              ? language === "ar"
                ? 'انقر على "+ ضيف وحدة" لإنشاء أول وحدة.'
                : 'Click "+ Add Unit" to create the first one.'
              : language === "ar"
                ? "ترقب محتوى جديد قريب."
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
          levelId={parseInt(effectiveGradeId, 10)}
          defaultSystem={effectiveSystemId as "general" | "azhari" | "baccalaureate" | "preparatory"}
          defaultGrade={effectiveGradeId as "1" | "2" | "3"}
          editingUnit={editingUnit}
          onClose={() => { setShowAddUnit(false); setEditingUnit(null); }}
          onSuccess={() => { setShowAddUnit(false); setEditingUnit(null); fetchUnits(); }}
        />
      )}

      {/* Admin Content Manager */}
      {isAdmin && <ManageUnitContent levelId={parseInt(effectiveGradeId, 10)} />}

      {/* Announcements Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.3 }}
        className="bg-card border border-blue-100/80 rounded-3xl p-8 shadow-lg dark:shadow-none shadow-blue-900/5"
      >
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-500/15 border border-blue-200/60 dark:border-blue-500/60 flex items-center justify-center">
            <span className="text-sm">📢</span>
          </div>
          <div>
            <h3 className="text-lg font-bold text-[#1E1B4B] dark:text-slate-100">{language === "ar" ? "الإعلانات والتحديثات" : "Announcements & Updates"}</h3>
            <p className="text-xs text-slate-400 dark:text-muted-foreground font-medium">{language === "ar" ? "ابقَ على اطلاع بالمحتوى الجديد" : "Stay informed about new content"}</p>
          </div>
        </div>
        <p className="text-sm text-slate-600 dark:text-muted-foreground leading-relaxed">
          {language === "ar"
            ? `ترقب رفع محتوى جديد وإعلانات مهمة لـ ${currentLevelDisplayMeta.title}.`
            : `Stay tuned for new content uploads and important announcements for ${currentLevelDisplayMeta.title}.`}
        </p>
      </motion.div>
    </main>
    </div>
  );
}