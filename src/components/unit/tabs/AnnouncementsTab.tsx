import { Megaphone, Sparkles } from 'lucide-react';

interface AnnouncementsTabProps {
  announcements?: any[];
}

export default function AnnouncementsTab({ announcements = [] }: AnnouncementsTabProps) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="relative">
        <div className="absolute inset-0 bg-orange-400/20 blur-3xl rounded-full animate-pulse" />
        <div className="relative bg-gradient-to-br from-orange-500 to-amber-600 p-6 rounded-full mb-6 shadow-2xl">
          <Megaphone className="h-16 w-16 text-white" />
        </div>
      </div>
      
      <h3 className="text-3xl font-bold text-gray-800 dark:text-white mb-3">
        📢 جاري رفع محتوى الإعلانات قريباً
      </h3>
      
      <p className="text-lg text-muted-foreground max-w-md mb-6 leading-relaxed">
        هنا سيتم نشر جميع التنبيهات الهامة المتعلقة بالحصص والمواعيد مباشرة من المستر!
      </p>
      
      <div className="flex items-center gap-2 bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 px-5 py-3 rounded-full font-medium">
        <Sparkles className="h-5 w-5 animate-bounce" />
        <span>ترقبوا التحديث القادم!</span>
      </div>
    </div>
  );
}