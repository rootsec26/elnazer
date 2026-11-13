import { Megaphone, Sparkles } from 'lucide-react';
import { useLanguage } from '../../../contexts/LanguageContext';

interface AnnouncementsTabProps {
  announcements?: any[];
}

export default function AnnouncementsTab({ announcements = [] }: AnnouncementsTabProps) {
  const { language, t, dir } = useLanguage();
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="relative">
        <div className="absolute inset-0 bg-orange-400/20 blur-3xl rounded-full animate-pulse" />
        <div className="relative bg-gradient-to-br from-orange-500 to-amber-600 p-6 rounded-full mb-6 shadow-2xl">
          <Megaphone className="h-16 w-16 text-white" />
        </div>
      </div>
      
      <h3 className="text-3xl font-bold text-gray-800 dark:text-foreground dark:text-white mb-3">
        📢 {language === "ar" ? "محتوى الإعلانات قادم قريب" : "Announcement content coming soon"}
      </h3>
      
      <p className="text-lg text-muted-foreground max-w-md mb-6 leading-relaxed">
        {language === "ar"
          ? "ستُنشر كل الإشعارات المهمة عن الحصص والجداول هنا مباشرة من المدرّس!"
          : "All important notifications about classes and schedules will be posted here directly by the teacher!"}
      </p>
      
      <div className="flex items-center gap-2 bg-orange-100 dark:bg-orange-500/15 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400 dark:text-orange-300 px-5 py-3 rounded-full font-medium">
        <Sparkles className="h-5 w-5 animate-bounce" />
        <span>{language === "ar" ? "ترقبوا التحديثات!" : "Stay tuned for updates!"}</span>
      </div>
    </div>
  );
}