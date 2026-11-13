import { BookOpen, Lock, ArrowRight } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';

interface UnitHeaderProps {
  unitName: string;
  levelName: string;
  hasAccess: boolean;
}

export default function UnitHeader({ unitName, levelName, hasAccess }: UnitHeaderProps) {
  const { language, t, dir } = useLanguage();
  return (
    <div className="relative overflow-hidden rounded-2xl border border-zinc-800/60">
      <div className="absolute inset-0 bg-gradient-to-br from-zinc-900 via-zinc-950 to-black" />
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-600" />
      <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3" />
      <div className="absolute bottom-0 left-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl translate-y-1/2 -translate-x-1/4" />

      <div className="relative z-10 p-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-zinc-500 dark:text-muted-foreground mb-6">
          <span className="hover:text-amber-400 dark:hover:text-amber-300 cursor-pointer transition-colors">{language === "ar" ? "الرئيسية" : "Home"}</span>
          <span className="text-zinc-600 dark:text-muted-foreground">/</span>
          <span className="hover:text-amber-400 dark:hover:text-amber-300 cursor-pointer transition-colors">{levelName}</span>
          <span className="text-zinc-600 dark:text-muted-foreground">/</span>
          <span className="text-amber-400 dark:text-amber-300 font-semibold">{unitName}</span>
        </div>

        {/* Header Content */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500/20 to-amber-500/5 border border-amber-500/30 flex items-center justify-center shadow-lg shadow-amber-500/10">
              <BookOpen className="w-7 h-7 text-amber-400 dark:text-amber-300" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-white mb-1">
                {unitName}
              </h1>
              <p className="text-zinc-400 dark:text-muted-foreground text-sm">
                {levelName} &bull; {language === "ar" ? "مادة اللغة الإنجليزية" : "English Subject"}
              </p>
            </div>
          </div>

          {!hasAccess && (
            <div className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/30 px-4 py-2 rounded-xl">
              <Lock className="w-4 h-4 text-amber-400 dark:text-amber-300" />
              <span className="text-amber-400 dark:text-amber-300 text-sm font-medium">{language === "ar" ? "محتوى مميز" : "Premium Content"}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
