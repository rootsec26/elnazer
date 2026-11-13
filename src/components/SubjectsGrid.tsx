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
            className="bg-card border border-border/80 rounded-3xl p-6 animate-pulse"
          >
            <div className="w-16 h-16 rounded-2xl bg-muted mx-auto mb-4"></div>
            <div className="h-4 bg-muted rounded-full mx-auto w-3/4"></div>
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
            className="bg-card border border-border/80 hover:border-purple-300 dark:hover:border-purple-500/40 rounded-3xl p-6 flex flex-col items-center text-center space-y-3 cursor-pointer shadow-2xs hover:shadow-md transition-all duration-300 group"
          >
            <div className="w-16 h-16 rounded-2xl bg-purple-50 dark:bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-100 flex items-center justify-center text-2xl group-hover:scale-110 transition-transform">
              <IconComponent className="w-7 h-7" />
            </div>

            <h3 className="text-base font-extrabold text-[#1E1B4B] dark:text-slate-100">
              {subject.name}
            </h3>

            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-500/10 border border-purple-100 px-3 py-1 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-purple-600"></span>
              {language === "ar" ? "استكشف المواد" : "Explore Materials"}
            </span>
          </div>
        );
      })}

      {filteredSubjects.length === 0 && (
        <div className="col-span-full text-center py-12">
          <BookOpen className="w-16 h-16 text-slate-300 dark:text-slate-200 mx-auto mb-4" />
          <h3 className="text-lg font-extrabold text-[#1E1B4B] dark:text-slate-100 mb-2">
            {language === "ar" ? "مفيش مواد متاحة" : "No Subjects Available"}
          </h3>
          <p className="text-xs text-muted-foreground font-medium">
            {language === "ar" ? "ستضاف مواد تعلم الإنجليزية قريب" : "English learning materials will be added soon"}
          </p>
        </div>
      )}
    </div>
  );
}