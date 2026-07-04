import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { GraduationCap, ArrowRight, Megaphone, Plus, BookOpen, Play, FileText, Award } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "../contexts/AuthContext";
import AddUnitForm from "../components/admin/AddUnitForm";
import ManageUnitContent from "../components/admin/ManageUnitContent";
import { CursorSpotlight } from "../components/CursorSpotlight";
import { SmartInsightCard } from "../components/SmartInsightCard";

interface LevelInfo {
  title: string;
  subtitle: string;
  description: string;
}

const LEVEL_CONFIG: Record<string, { name: string; gradeId: string }> = {
  "1": { name: "1st Secondary", gradeId: "79adb234-73ec-49cc-9e10-11c252c117a4" },
  "2": { name: "2nd Secondary", gradeId: "79adb234-73ec-49cc-9e10-11c252c117a4" },
  "3": { name: "3rd Secondary", gradeId: "79adb234-73ec-49cc-9e10-11c252c117a4" },
};

const SECONDARY_LEVELS: Record<string, LevelInfo> = {
  "1st Secondary": {
    title: "1st Secondary",
    subtitle: "First Year of Secondary School",
    description:
      "Begin your English journey with foundational grammar, vocabulary, and basic communication skills.",
  },
  "2nd Secondary": {
    title: "2nd Secondary",
    subtitle: "Second Year of Secondary School",
    description:
      "Advance your skills with literature appreciation, complex grammatical structures, and expanded vocabulary.",
  },
  "3rd Secondary": {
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
  const [units, setUnits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddUnit, setShowAddUnit] = useState(false);

  const levelConfig = levelId ? LEVEL_CONFIG[levelId] : null;
  const decodedLevel = levelConfig?.name || "";
  const levelInfo = SECONDARY_LEVELS[decodedLevel as keyof typeof SECONDARY_LEVELS];

  useEffect(() => {
    if (!levelId) return;
    const fetchUnits = async () => {
      const { data, error } = await supabase
        .from("units")
        .select("*")
        .eq("secondary_level", decodedLevel);
      if (error) {
        console.error("Error fetching units:", error);
      } else {
        setUnits(data);
      }
      setLoading(false);
    };
    fetchUnits();
  }, [levelId, decodedLevel]);

  if (!levelInfo) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-white mb-4">Invalid Level</h1>
          <p className="text-zinc-400 mb-6">The requested level does not exist.</p>
          <button
            onClick={() => navigate("/")}
            className="px-6 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-500 transition-all"
          >
            Return to Home
          </button>
        </div>
      </div>
    );
  }

  const unitStats = (unit: any) => {
    return {
      videos: unit.video_count || 0,
      files: unit.file_count || 0,
      quizzes: unit.quiz_count || 0,
    };
  };

  return (
    <div className="min-h-screen space-y-8 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Premium Level Header */}
      <motion.div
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
            onClick={() => navigate("/")}
            className="flex items-center gap-2 text-sm text-zinc-500 hover:text-amber-400 transition-colors mb-6 group"
          >
            <ArrowRight className="w-4 h-4 rotate-180 group-hover:-translate-x-1 transition-transform" />
            Back to Home
          </button>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500/20 to-amber-500/5 border border-amber-500/30 flex items-center justify-center shadow-lg shadow-amber-500/10">
              <GraduationCap className="w-8 h-8 text-amber-400" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-1">
                <span className="px-3 py-1 text-xs font-bold tracking-wider uppercase bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-full">
                  {levelInfo.title}
                </span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold text-white mt-2 mb-1">
                {levelInfo.title}
              </h1>
              <p className="text-zinc-400 text-sm">{levelInfo.subtitle}</p>
            </div>
          </div>

          <p className="text-zinc-400 max-w-2xl leading-relaxed mt-6 text-sm">
            {levelInfo.description}
          </p>
        </div>
      </motion.div>

      {/* Units Section Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="flex items-center justify-between"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
            <BookOpen className="w-4 h-4 text-indigo-400" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Units</h2>
            <p className="text-xs text-zinc-500">{units.length} units available</p>
          </div>
        </div>

        {isAdmin && (
          <button
            onClick={() => setShowAddUnit(true)}
            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-medium rounded-xl shadow-lg shadow-indigo-600/20 hover:from-indigo-500 hover:to-purple-500 hover:scale-105 transition-all"
          >
            <Plus className="w-4 h-4" />
            Add Unit
          </button>
        )}
      </motion.div>

      {/* Units Grid */}
      {loading ? (
        <div className="grid gap-8 grid-cols-1 md:grid-cols-2 lg:grid-cols-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 rounded-2xl bg-zinc-900/30 backdrop-blur-lg border border-zinc-800/50 animate-pulse" />
          ))}
        </div>
      ) : units?.filter((unit) => unit?.id).length > 0 ? (
        <div className="grid gap-8 grid-cols-1 md:grid-cols-2 lg:grid-cols-2">
          {units
            ?.filter((unit) => unit?.id)
            .map((unit, index) => {
              const stats = unitStats(unit);
              return (
                <CursorSpotlight key={unit.id}>
                  <motion.button
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ type: "spring", stiffness: 300, damping: 20, delay: index * 0.1 }}
                    whileHover={{ scale: 1.02, transition: { type: "spring", stiffness: 400, damping: 25 } }}
                    onClick={() => {
                      if (!user) {
                        navigate("/login");
                        return;
                      }
                      navigate(`/level/${levelId}/unit/${unit.id}`);
                    }}
                    className="text-left group w-full"
                  >
                  <div
                    className="bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-8 transition-all duration-300 hover:border-indigo-500/50 hover:shadow-[0_0_40px_rgba(99,102,241,0.15)] h-full flex flex-col"
                  >
                    {/* Unit Icon */}
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-violet-500/10 border border-indigo-500/20 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform duration-300 shadow-lg shadow-indigo-500/10">
                      <BookOpen className="w-8 h-8 text-indigo-400" />
                    </div>

                    {/* Unit Number */}
                    <span className="text-indigo-400 font-semibold tracking-wider uppercase text-xs mb-2">
                      Unit {(index + 1).toString().padStart(2, "0")}
                    </span>

                    {/* Title */}
                    <h3 className="text-zinc-100 font-bold text-2xl mb-2 group-hover:text-white transition-colors">
                      {unit.title}
                    </h3>

                    {/* Description */}
                    {unit.description ? (
                      <p className="text-zinc-400 text-sm leading-relaxed flex-grow line-clamp-2">
                        {unit.description}
                      </p>
                    ) : (
                      <p className="text-zinc-500 text-sm italic flex-grow">
                        No description provided.
                      </p>
                    )}

                    {/* Stats Bar */}
                    <div className="flex items-center gap-4 mt-6 pt-5 border-t border-zinc-800/60">
                      <div className="flex items-center gap-2">
                        <div className="p-2 rounded-xl bg-sky-500/10 shadow-[0_0_15px_rgba(56,189,248,0.15)]">
                          <Play className="w-4 h-4 text-sky-400" />
                        </div>
                        <span className="text-sm text-sky-400 font-bold">
                          {stats.videos} <span className="text-sky-400/60 font-medium">Videos</span>
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="p-2 rounded-xl bg-emerald-500/10 shadow-[0_0_15px_rgba(52,211,153,0.15)]">
                          <FileText className="w-4 h-4 text-emerald-400" />
                        </div>
                        <span className="text-sm text-emerald-400 font-bold">
                          {stats.files} <span className="text-emerald-400/60 font-medium">Booklets</span>
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="p-2 rounded-xl bg-amber-500/10 shadow-[0_0_15px_rgba(251,191,36,0.15)]">
                          <Award className="w-4 h-4 text-amber-400" />
                        </div>
                        <span className="text-sm text-amber-400 font-bold">
                          {stats.quizzes} <span className="text-amber-400/60 font-medium">Quizzes</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.button>
                </CursorSpotlight>
              );
            })}
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="flex flex-col items-center justify-center py-20 rounded-2xl bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 border-dashed"
        >
          <div className="w-20 h-20 rounded-2xl bg-zinc-800/50 border border-zinc-700/50 flex items-center justify-center mb-4">
            <BookOpen className="w-10 h-10 text-zinc-600" />
          </div>
          <p className="text-zinc-400 text-center mb-2 font-medium">No units available yet.</p>
          <p className="text-zinc-500 text-sm text-center">
            {isAdmin ? 'Click "Add Unit" to create the first one.' : "Check back soon for new content."}
          </p>
        </motion.div>
      )}

      {/* Smart Insight Card */}
      <SmartInsightCard
        unitTitle={levelInfo.title}
        videoCount={units.reduce((sum, u) => sum + (u.video_count || 0), 0)}
        quizCount={units.reduce((sum, u) => sum + (u.quiz_count || 0), 0)}
      />

      {/* Add Unit Modal */}
      {showAddUnit && (
        <AddUnitForm
          levelId={parseInt(levelId || "0", 10)}
          onClose={() => setShowAddUnit(false)}
          onSuccess={(newUnit) => setUnits([...units, newUnit])}
        />
      )}

      {/* Admin Content Manager */}
      {isAdmin && <ManageUnitContent levelId={parseInt(levelId || "0", 10)} />}

      {/* Announcements Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.3 }}
        className="bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-8"
      >
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
            <Megaphone className="w-4 h-4 text-amber-400" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">Announcements & Updates</h3>
            <p className="text-xs text-zinc-500">Stay informed about new content</p>
          </div>
        </div>
        <p className="text-sm text-zinc-400 leading-relaxed">
          Stay tuned for new content uploads and important announcements for {levelInfo.title}.
        </p>
      </motion.div>
    </div>
  );
}
