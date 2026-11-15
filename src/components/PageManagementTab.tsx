import { Layout, Eye, EyeOff, Search } from "lucide-react";
import { useState, useMemo } from "react";
import { useSubjects } from "../hooks/useSubjects";

export function PageManagementTab() {
  const { subjects, loading, updateSubjectVisibility } = useSubjects();
  const [searchTerm, setSearchTerm] = useState("");

  const filteredSubjects = useMemo(() => {
    if (!searchTerm) return subjects;
    return subjects.filter((s) =>
      s.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [subjects, searchTerm]);

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Layout className="w-5 h-5 text-blue-500" />
            Home Page Content Management
          </h2>
          <p className="text-sm text-slate-400 dark:text-slate-500 mt-1">
            Control which subjects appear to students on the home page
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-[#0B1530] rounded-xl shadow-sm dark:shadow-none p-4 border border-slate-100 dark:border-white/10">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 dark:text-slate-500 w-4 h-4" />
          <input
            type="text"
            placeholder="Search for a subject..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-slate-200 dark:border-white/10 rounded-lg bg-white dark:bg-[#0B1530] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 focus:border-blue-400 transition-all"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredSubjects.map((subject) => (
          <div
            key={subject.id}
            className={`p-5 rounded-xl border transition-all duration-300 ${
              subject.show_on_home
                ? "bg-white border-slate-100"
                : "bg-slate-50 border-slate-200 opacity-75"
            }`}
          >
            <div className="flex justify-between items-start mb-4">
              <h3 className={`font-bold text-base ${
                subject.show_on_home ? "text-slate-800" : "text-slate-500"
              }`}>
                {subject.name}
              </h3>
              <div className={`p-2 rounded-lg ${
                subject.show_on_home ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-400"
              }`}>
                {subject.show_on_home ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-white/10">
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
                {subject.show_on_home ? "Visible to students" : "Hidden"}
              </span>
              <button
                onClick={() => updateSubjectVisibility(subject.id, !subject.show_on_home)}
                className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${
                  subject.show_on_home
                    ? "bg-red-50 text-red-600 hover:bg-red-100"
                    : "bg-gradient-to-r from-indigo-500 to-blue-600 text-white hover:from-indigo-600 hover:to-blue-700 shadow-md shadow-blue-100"
                }`}
              >
                {subject.show_on_home ? "Hide" : "Show"}
              </button>
            </div>
          </div>
        ))}
      </div>

      {filteredSubjects.length === 0 && (
        <div className="text-center py-12 bg-slate-50 dark:bg-white/[0.04] rounded-xl border-2 border-dashed border-slate-200 dark:border-white/10">
          <Layout className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 dark:text-slate-400">No subjects match your search</p>
        </div>
      )}
    </div>
  );
}
