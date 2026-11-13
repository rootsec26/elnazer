import { Bell } from "lucide-react";
import type { Notification } from "../types/database";
import { NotificationItem } from "./NotificationItem";
import {
  NOTIFICATION_STYLES,
  NOTIFICATION_ACCESSIBILITY,
} from "../constants/notifications";
import { useLanguage } from "../contexts/LanguageContext";

interface NotificationListProps {
  notifications: Notification[];
  loading: boolean;
  onNotificationClick: (notification: Notification) => void;
  onNotificationDelete: (notificationId: string) => void;
}

function LoadingState() {
  const { language, t, dir } = useLanguage();
  return (
    <div className={NOTIFICATION_STYLES.emptyState}>
      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-amber-500 mx-auto"></div>
      <p className="text-lg font-medium text-muted-foreground mt-2">
        {language === "ar" ? "بنحمّل..." : NOTIFICATION_ACCESSIBILITY.loading}
      </p>
    </div>
  );
}

function EmptyState() {
  const { language, t, dir } = useLanguage();
  return (
    <div className={NOTIFICATION_STYLES.emptyState}>
      <div className="relative">
        <div className="w-16 h-16 rounded-full bg-amber-50 dark:bg-amber-500/10 border border-amber-100 flex items-center justify-center">
          <Bell className="w-8 h-8 text-amber-600 dark:text-amber-400 relative z-10" />
        </div>
      </div>
      <div className="space-y-2 relative z-10">
        <p className="text-xl font-bold text-slate-600 dark:text-muted-foreground">
          {language === "ar" ? "مفيش إشعارات" : NOTIFICATION_ACCESSIBILITY.empty}
        </p>
        <p className="text-sm text-slate-400 dark:text-muted-foreground max-w-[200px] mx-auto">
          {language === "ar"
            ? "مفيش تنبيهات جديدة في الوقت الحالي. سنخطرك عند وصول شيء جديد!"
            : "There are no new alerts at the moment. We'll notify you when something new arrives!"}
        </p>
      </div>
    </div>
  );
}

export function NotificationList({
  notifications,
  loading,
  onNotificationClick,
  onNotificationDelete,
}: NotificationListProps) {
  const { language, t, dir } = useLanguage();
  if (loading) {
    return <LoadingState />;
  }

  if (notifications.length === 0) {
    return <EmptyState />;
  }

  return (
    <div
      className={NOTIFICATION_STYLES.list}
      role="list"
      aria-label={language === "ar" ? "قائمة الإشعارات" : "Notifications list"}
    >
      <div className="divide-y divide-amber-100/70">
        {notifications.map((notification) => (
          <div key={notification.id} role="listitem">
            <NotificationItem
              notification={notification}
              onClick={onNotificationClick}
              onDelete={onNotificationDelete}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
