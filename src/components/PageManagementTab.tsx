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
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <Layout className="w-5 h-5 text-purple-500" />
            Home Page Content Management
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Control which subjects appear to students on the home page
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm p-4 border border-slate-100">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
          <input
            type="text"
            placeholder="Search for a subject..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg bg-white text-slate-700 placeholder:text-slate-400 hover:border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-400 transition-all"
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

            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
              <span className="text-sm font-medium text-slate-500">
                {subject.show_on_home ? "Visible to students" : "Hidden"}
              </span>
              <button
                onClick={() => updateSubjectVisibility(subject.id, !subject.show_on_home)}
                className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${
                  subject.show_on_home
                    ? "bg-red-50 text-red-600 hover:bg-red-100"
                    : "bg-gradient-to-r from-indigo-500 to-purple-600 text-white hover:from-indigo-600 hover:to-purple-700 shadow-md shadow-purple-100"
                }`}
              >
                {subject.show_on_home ? "Hide" : "Show"}
              </button>
            </div>
          </div>
        ))}
      </div>

      {filteredSubjects.length === 0 && (
        <div className="text-center py-12 bg-slate-50 rounded-xl border-2 border-dashed border-slate-200">
          <Layout className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500">No subjects match your search</p>
        </div>
      )}
    </div>
  );
}
