import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { Sparkles, BookOpen } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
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
  id: string;
  secondary_level: string;
  unit_name: string;
}

const ITEMS_PER_PAGE = 20;

function QuizDashboardPage(_props: QuizDashboardPageProps) {
  const { isAdmin } = useAuth();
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
    supabase.from("units").select("id, secondary_level, unit_name").order("unit_name").then(({ data }) => {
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
    setFilteredUnits(units.filter((u) => u.secondary_level === gradeName));
    setSelectedUnitId("");
  }, [selectedGradeId, grades, units]);

  const loadQuizzes = useCallback(async () => {
    try {
      setLoading(true);

      // Calculate range for server-side pagination
      const from = (currentPage - 1) * ITEMS_PER_PAGE;
      const to = from + ITEMS_PER_PAGE - 1;

      let query = supabase
        .from("quizzes_with_ratings")
        .select("*", { count: "exact" });

      if (!isAdmin) {
        query = query.eq("status", "approved");
      }

      if (selectedGradeId) {
        query = query.eq("grade_id", selectedGradeId);
      }

      if (selectedUnitId) {
        query = query.eq("unit_id", selectedUnitId);
      }

      // Apply search filter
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
    if (!confirm("Are you sure you want to delete this quiz?")) return;
    try {
      const { error } = await supabase.from("quizzes").delete().eq("id", id);
      if (error) throw error;
      // Refetch to get accurate count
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
      <div className="min-h-screen bg-obsidian flex items-center justify-center">
        <div className="relative">
          <div className="animate-spin rounded-full h-14 w-14 border-2 border-gold/30 border-t-gold" />
          <div className="absolute inset-0 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-gold" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-obsidian">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="glass-premium rounded-2xl p-6 border-white/[0.06] shadow-[0_8px_32px_rgba(0,0,0,0.3)] mb-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-gold/20 to-gold/5 border border-gold/20 flex items-center justify-center shadow-[0_0_20px_rgba(226,183,85,0.08)]">
              <BookOpen className="w-6 h-6 text-gold" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Quizzes
              </h1>
              <p className="text-sm text-gray-400 mt-0.5">
                Browse, take, and manage your quizzes ({totalCount} total)
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-4">
            <div className="w-full sm:w-56">
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Grade</label>
              <select value={selectedGradeId} onChange={(e) => { setSelectedGradeId(e.target.value); setCurrentPage(1); }} className="w-full px-3 py-2 rounded-lg text-sm border border-zinc-800 bg-zinc-900 text-zinc-100 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500">
                <option className="bg-zinc-900 text-zinc-100" value="">All Grades</option>
                {grades.map((g) => (
                  <option className="bg-zinc-900 text-zinc-100" key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </div>
            <div className="w-full sm:w-56">
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Unit</label>
              <select value={selectedUnitId} onChange={(e) => { setSelectedUnitId(e.target.value); setCurrentPage(1); }} disabled={!selectedGradeId} className="w-full px-3 py-2 rounded-lg text-sm border border-zinc-800 bg-zinc-900 text-zinc-100 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed">
                <option className="bg-zinc-900 text-zinc-100" value="">All Units</option>
                {filteredUnits.map((u) => (
                  <option className="bg-zinc-900 text-zinc-100" key={u.id} value={u.id}>{u.unit_name}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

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
