import { BookOpen } from "lucide-react";
import { SUBJECT_ICONS } from "../constants/subjects";
import { useSubjects } from "../hooks/useSubjects";
import { useLanguage } from "../contexts/LanguageContext";

interface SubjectsGridProps {
  onSubjectClick?: (subjectName: string) => void;
  showOnlyOnHome?: boolean;
}

export function SubjectsGrid({ onSubjectClick, showOnlyOnHome = false }: SubjectsGridProps) {
  const { language, t, dir } = useLanguage();
  const { subjects, loading } = useSubjects();

  const filteredSubjects = showOnlyOnHome
    ? subjects.filter(s => s.show_on_home)
    : subjects;

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {Array.from({ length: 8 }).map((_, index) => (
          <div
            key={index}
            className="bg-white border border-slate-200/80 rounded-3xl p-6 animate-pulse"
          >
            <div className="w-16 h-16 rounded-2xl bg-slate-100 mx-auto mb-4"></div>
            <div className="h-4 bg-slate-100 rounded-full mx-auto w-3/4"></div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
      {filteredSubjects.map((subject) => {
        const IconComponent = SUBJECT_ICONS[subject.name] || BookOpen;

        return (
          <div
            key={subject.id}
            onClick={() => onSubjectClick?.(subject.name)}
            className="bg-white border border-slate-200/80 hover:border-purple-300 rounded-3xl p-6 flex flex-col items-center text-center space-y-3 cursor-pointer shadow-2xs hover:shadow-md transition-all duration-300 group"
          >
            <div className="w-16 h-16 rounded-2xl bg-purple-50 text-purple-600 border border-purple-100 flex items-center justify-center text-2xl group-hover:scale-110 transition-transform">
              <IconComponent className="w-7 h-7" />
            </div>

            <h3 className="text-base font-extrabold text-[#1E1B4B]">
              {subject.name}
            </h3>

            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-purple-600 bg-purple-50 border border-purple-100 px-3 py-1 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-purple-600"></span>
              {language === "ar" ? "استكشف المواد" : "Explore Materials"}
            </span>
          </div>
        );
      })}

      {filteredSubjects.length === 0 && (
        <div className="col-span-full text-center py-12">
          <BookOpen className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-extrabold text-[#1E1B4B] mb-2">
            {language === "ar" ? "لا توجد مواد متاحة" : "No Subjects Available"}
          </h3>
          <p className="text-xs text-slate-500 font-medium">
            {language === "ar" ? "ستضاف مواد تعلم الإنجليزية قريباً" : "English learning materials will be added soon"}
          </p>
        </div>
      )}
    </div>
  );
}