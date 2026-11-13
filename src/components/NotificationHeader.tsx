import { X } from "lucide-react";
import { NOTIFICATION_ACCESSIBILITY } from "../constants/notifications";
import { useLanguage } from "../contexts/LanguageContext";

interface NotificationHeaderProps {
  unreadCount: number;
  onClose: () => void;
  onMarkAllAsRead?: () => void;
  isMarkingAll?: boolean;
}

export function NotificationHeader({
  unreadCount,
  onClose,
  onMarkAllAsRead,
  isMarkingAll = false,
}: NotificationHeaderProps) {
  const { language, t, dir } = useLanguage();
  return (
    <div className="p-5 border-b border-amber-100/70 bg-amber-50/40 dark:bg-amber-500/40 backdrop-blur-sm">
      <div className="flex items-center justify-between flex-row-reverse">
        <button
          onClick={onClose}
          className="p-2 hover:bg-muted rounded-full transition-all duration-200 text-slate-400 dark:text-muted-foreground hover:text-slate-600 dark:hover:text-muted-foreground"
          title={language === "ar" ? "اقفل قائمة الإشعارات" : NOTIFICATION_ACCESSIBILITY.closeButton}
          aria-label={language === "ar" ? "اقفل قائمة الإشعارات" : NOTIFICATION_ACCESSIBILITY.closeButton}
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          {unreadCount > 0 && onMarkAllAsRead && (
            <button
              onClick={onMarkAllAsRead}
              disabled={isMarkingAll}
              className={`text-xs font-bold tracking-wide uppercase transition-all duration-200 rounded-lg px-3 py-1.5 ${
                isMarkingAll
                  ? "text-slate-400 dark:text-muted-foreground cursor-not-allowed bg-muted"
                  : "text-amber-600 dark:text-amber-400 hover:text-white bg-amber-50 dark:bg-amber-500/10 hover:bg-amber-600 shadow-sm"
              }`}
              title={language === "ar" ? "تحديد كل الإشعارات كمقروءة" : "Mark all notifications as read"}
              aria-label={
                language === "ar"
                  ? `تحديد ${unreadCount} إشعارات كمقروءة`
                  : `Mark ${unreadCount} notifications as read`
              }
            >
              {isMarkingAll ? (
                <span className="flex items-center gap-2">
                  <div className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  {language === "ar" ? "بنحدّث..." : "Updating..."}
                </span>
              ) : (
                language === "ar" ? "تحديد الكل كمقروء" : "Mark All as Read"
              )}
            </button>
          )}
        </div>

        <h3 className="text-xl font-bold text-slate-800 dark:text-foreground flex-shrink-0 tracking-tight">
          {language === "ar" ? "الإشعارات" : "Notifications"}
          {unreadCount > 0 && (
            <span className="ms-2 text-sm font-medium px-2 py-0.5 bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 rounded-full">
              {unreadCount}
            </span>
          )}
        </h3>
      </div>
    </div>
  );
}
