import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { BookOpen, Layers, ChevronRight, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";

interface ManageUnitContentProps {
  levelId: number;
}

export default function ManageUnitContent({ levelId }: ManageUnitContentProps) {
  const [units, setUnits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUnits = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("units")
        .select("*")
        .eq("level_id", levelId)
        .order("title", { ascending: true });
      if (!error && data) setUnits(data);
      setLoading(false);
    };
    fetchUnits();
  }, [levelId]);

  if (loading) {
    return (
      <div className="mt-6 bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-8">
        <div className="flex items-center gap-3 mb-4">
          <Layers className="w-5 h-5 text-amber-500" />
          <h3 className="text-base font-semibold text-zinc-100">Manage Units</h3>
        </div>
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 bg-zinc-800/50 rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (units.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.4 }}
      className="mt-6 bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-8"
    >
      {/* Section Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
            <Layers className="w-4 h-4 text-amber-500" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Manage Units</h3>
            <p className="text-xs text-zinc-500">{units.length} unit{units.length !== 1 ? "s" : ""} in this level</p>
          </div>
        </div>
        <span className="text-xs text-zinc-500 bg-zinc-800/60 border border-zinc-700/50 px-2.5 py-1 rounded-full">
          Admin View
        </span>
      </div>

      {/* Units Table */}
      <div className="space-y-1.5">
        {units.map((unit, index) => (
          <div
            key={unit.id}
            className="group flex items-center justify-between gap-3 px-4 py-3 bg-zinc-800/30 hover:bg-zinc-800/60 border border-zinc-800/50 hover:border-indigo-500/50 rounded-xl transition-all duration-200 cursor-default"
          >
            <div className="flex items-center gap-3 min-w-0">
              {/* Index badge */}
              <span className="w-6 h-6 flex items-center justify-center text-xs font-bold text-amber-500/70 bg-amber-500/10 border border-amber-500/20 rounded-lg shrink-0">
                {index + 1}
              </span>
              <BookOpen className="w-4 h-4 text-zinc-500 group-hover:text-amber-400 transition-colors shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-white truncate group-hover:text-amber-400 transition-colors">
                  {unit.title || unit.unit_name || "Untitled Unit"}
                </p>
                {unit.description && (
                  <p className="text-xs text-zinc-500 truncate mt-0.5">{unit.description}</p>
                )}
              </div>
            </div>
              <ChevronRight className="w-4 h-4 text-zinc-600 group-hover:text-amber-400 transition-all duration-200 group-hover:translate-x-0.5 shrink-0" />
          </div>
        ))}
      </div>
    </motion.div>
  );
}