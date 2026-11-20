import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { BookOpen, ChevronDown } from "lucide-react";
import { supabase } from "../lib/supabase";
import { resolveContentLevel, getContentLevelDisplay } from "../constants/systems";
import { useAcademicSystems } from "../hooks/useAcademicSystems";
import { resolveUnitUuid, toUuidOrNull } from "../lib/uuid";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { QuizzesTab } from "../components/QuizzesTab";
import type { QuizWithRatings } from "../types/database";

interface QuizDashboardPageProps {
  onNavigate?: (page: string, id?: string) => void;
}

interface Grade {
  id: string;
  name: string;
}

interface Unit {
  id: number | string;
  uuid_id?: string | null;
  secondary_level: string;
  unit_name: string;
}

const ITEMS_PER_PAGE = 20;

function QuizDashboardPage(_props: QuizDashboardPageProps) {
  const { language, t, dir } = useLanguage();
  const { isAdmin } = useAuth();
  useAcademicSystems();
  const [searchParams] = useSearchParams();
  const [quizzes, setQuizzes] = useState<QuizWithRatings[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");

  const [grades, setGrades] = useState<Grade[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [selectedGradeId, setSelectedGradeId] = useState("");
  const [selectedUnitId, setSelectedUnitId] = useState("");
  const [filteredUnits, setFilteredUnits] = useState<Unit[]>([]);

  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE);

  useEffect(() => {
    supabase.from("grades").select("id, name").order("name").then(({ data }) => {
      if (data) setGrades(data);
    });
    supabase.from("units").select("id, uuid_id, secondary_level, unit_name").order("unit_name").then(({ data }) => {
      if (data) setUnits(data);
    });
  }, []);

  useEffect(() => {
    if (!selectedGradeId) {
      setFilteredUnits([]);
      setSelectedUnitId("");
      return;
    }
    const gradeName = grades.find((g) => g.id === selectedGradeId)?.name;
    if (!gradeName) { setFilteredUnits([]); setSelectedUnitId(""); return; }
    const target = resolveContentLevel(gradeName);
    setFilteredUnits(units.filter((u) => {
      // Only units with a real UUID can be matched against quizzes.unit_id.
      if (!resolveUnitUuid(u)) return false;
      const resolved = resolveContentLevel(u.secondary_level);
      if (resolved) {
        return !!target && resolved.systemId === target.systemId && resolved.gradeId === target.gradeId;
      }
      return u.secondary_level?.trim().toLowerCase() === gradeName.trim().toLowerCase();
    }));
    setSelectedUnitId("");
  }, [selectedGradeId, grades, units]);

  const loadQuizzes = useCallback(async () => {
    try {
      setLoading(true);

      const from = (currentPage - 1) * ITEMS_PER_PAGE;
      const to = from + ITEMS_PER_PAGE - 1;

      let query = supabase
        .from("quizzes_with_ratings")
        .select("*", { count: "exact" });

      if (!isAdmin) {
        query = query.eq("status", "approved");
      }

      if (selectedGradeId) {
        const gradeUuid = toUuidOrNull(selectedGradeId);
        if (gradeUuid) query = query.eq("grade_id", gradeUuid);
      }

      if (selectedUnitId) {
        // quizzes.unit_id is a UUID column: never send the numeric units.id.
        const unitUuid = toUuidOrNull(selectedUnitId);
        if (unitUuid) query = query.eq("unit_id", unitUuid);
      }

      if (searchTerm) {
        query = query.or(`title.ilike.%${searchTerm}%,description.ilike.%${searchTerm}%`);
      }

      const { data, error, count } = await query
        .order("created_at", { ascending: false })
        .range(from, to);

      if (error) {
        console.error("[QuizDashboard] quizzes_with_ratings fetch failed:", { code: error.code, message: error.message, details: error.details, hint: error.hint });
        throw error;
      }
      setQuizzes(data || []);
      setTotalCount(count || 0);
    } catch (error: any) {
      console.error("[QuizDashboard] useQuizzes exception:", error?.message || error, JSON.stringify(error, null, 2));
      setQuizzes([]);
    } finally {
      setLoading(false);
    }
  }, [isAdmin, selectedGradeId, selectedUnitId, currentPage, searchTerm]);

  useEffect(() => {
    loadQuizzes();
  }, [loadQuizzes]);

  const handleDeleteQuiz = async (id: string) => {
    if (!confirm(language === "ar" ? "متأكد إنك عايز تمسح الاختبار ده؟" : "Are you sure you want to delete this quiz?")) return;
    try {
      const { error } = await supabase.from("quizzes").delete().eq("id", id);
      if (error) throw error;
      loadQuizzes();
    } catch (error) {
      console.error("Error deleting quiz:", error);
    }
  };

  const handleUpdateStatus = async (id: string, status: "approved" | "rejected") => {
    try {
      await supabase.from("quizzes").update({ status }).eq("id", id);
      loadQuizzes();
    } catch (error) {
      console.error("Error updating quiz status:", error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8fafc] dark:bg-muted flex items-center justify-center">
        <div className="relative">
          <div className="animate-spin rounded-full h-14 w-14 border-2 border-blue-200 dark:border-blue-500/30 border-t-blue-600" />
          <div className="absolute inset-0 flex items-center justify-center">
            <BookOpen className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-muted p-6 md:p-10 font-sans text-slate-800 dark:text-foreground">
      <div className="max-w-6xl mx-auto space-y-6">

        {/* TOP HERO CONTAINER */}
        <div className="relative overflow-hidden bg-card rounded-3xl p-6 md:p-8 lg:p-10 border border-slate-100 dark:border-border shadow-[0_4px_25px_rgba(0,0,0,0.03)] flex flex-col md:flex-row justify-between items-start md:items-center min-h-[280px] md:min-h-[340px]">
          {/* Ambient glow effects */}
          <div className="absolute top-1/2 -right-20 -translate-y-1/2 w-[500px] h-[500px] bg-blue-100/40 dark:bg-blue-500/40 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute top-0 right-1/4 w-80 h-80 bg-indigo-50/50 dark:bg-indigo-500/50 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute -bottom-20 -left-20 w-64 h-64 bg-blue-50/60 dark:bg-blue-500/60 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 space-y-6 max-w-lg">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-500/10 border border-blue-100 dark:border-blue-400/25 flex items-center justify-center text-blue-600 dark:text-blue-400 shadow-sm dark:shadow-none">
                <BookOpen className="w-8 h-8" />
              </div>
              <div>
                <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 dark:text-foreground tracking-tight">{language === "ar" ? "الاختبارات" : "Quizzes"}</h1>
                <p className="text-sm md:text-base text-muted-foreground mt-0.5">
                  {language === "ar"
                    ? `تصفح واستعد وأدر اختباراتك (إجمالي ${totalCount})`
                    : `Browse, take, and manage your quizzes (${totalCount} total)`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-400 dark:text-muted-foreground uppercase tracking-wider">{language === "ar" ? "الصف" : "Grade"}</label>
                <div className="relative">
                  <select
                    value={selectedGradeId}
                    onChange={(e) => { setSelectedGradeId(e.target.value); setCurrentPage(1); }}
                    className="appearance-none bg-card border border-border rounded-xl px-4 py-3 pr-10 text-sm font-semibold text-slate-700 dark:text-muted-foreground hover:border-blue-300 dark:hover:border-blue-500/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 transition cursor-pointer min-w-[170px]"
                  >
                    <option value="">{language === "ar" ? "كل الصفوف" : "All Grades"}</option>
                    {grades.map((g) => (
                      <option key={g.id} value={g.id}>{getContentLevelDisplay(g.name, language === "ar" ? "ar" : "en")}</option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-blue-500 dark:text-blue-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-400 dark:text-muted-foreground uppercase tracking-wider">{language === "ar" ? "الوحدة" : "Unit"}</label>
                <div className="relative">
                  <select
                    value={selectedUnitId}
                    onChange={(e) => { setSelectedUnitId(e.target.value); setCurrentPage(1); }}
                    disabled={!selectedGradeId}
                    className="appearance-none bg-card border border-border rounded-xl px-4 py-3 pr-10 text-sm font-semibold text-slate-700 dark:text-muted-foreground hover:border-blue-300 dark:hover:border-blue-500/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 transition cursor-pointer min-w-[170px] disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <option value="">{language === "ar" ? "كل الوحدات" : "All Units"}</option>
                    {filteredUnits.map((u) => {
                      const value = resolveUnitUuid(u) ?? "";
                      return (
                        <option key={value || String(u.id)} value={value}>{u.unit_name}</option>
                      );
                    })}
                  </select>
                  <ChevronDown className="w-4 h-4 text-blue-500 dark:text-blue-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-8 md:mt-0 flex justify-end items-center">
            <div className="relative">
              {/* Glow effect behind image */}
              <div className="absolute inset-0 bg-gradient-to-br from-blue-300/40 via-violet-200/30 to-indigo-200/40 rounded-full blur-3xl scale-125" />
              <img
                src="/Screenshot 2026-08-03 055438 asdff.jpg"
                alt={language === "ar" ? "بانر لوحة الاختبارات" : "Quizzes Dashboard Banner"}
                className="relative w-[320px] h-auto md:w-[480px] lg:w-[560px] object-contain drop-shadow-2xl rounded-3xl border-4 border-white/60 shadow-[0_8px_40px_rgba(167,139,250,0.35)] hover:scale-[1.03] transition-transform duration-500"
              />
            </div>
          </div>
        </div>

        {/* QUIZ LIST SECTION */}
        <QuizzesTab
          quizzes={quizzes}
          totalCount={totalCount}
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          onDeleteQuiz={handleDeleteQuiz}
          onUpdateStatus={handleUpdateStatus}
          onSearch={setSearchTerm}
          isLoading={loading}
        />
      </div>
    </div>
  );
}

export default QuizDashboardPage;
