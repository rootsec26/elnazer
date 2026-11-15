import React, { useState, useRef, useEffect } from "react";
import { Bell } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useNotifications } from "../hooks/useNotifications";
import { NotificationHeader } from "./NotificationHeader";
import { NotificationList } from "./NotificationList";
import {
  NOTIFICATION_STYLES,
  NOTIFICATION_ACCESSIBILITY,
  NOTIFICATION_LIMITS,
} from "../constants/notifications";
import type { Notification } from "../types/database";
import { useLanguage } from "../contexts/LanguageContext";

export const NotificationDropdown = React.memo(function NotificationDropdown() {
  const { language, t, dir } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const {
    notifications,
    loading,
    unreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification,
  } = useNotifications();

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () =>
        document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isOpen]);

  // Close dropdown when pressing Escape
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
      return () => document.removeEventListener("keydown", handleEscape);
    }
  }, [isOpen]);

  const handleNotificationClick = async (notification: Notification) => {
    if (!notification.read) {
      await markAsRead(notification.id);
    }
    // Navigation can be added here if the notification contains a link
    setIsOpen(false);
  };

  const handleMarkAllAsRead = async () => {
    setIsMarkingAll(true);
    try {
      await markAllAsRead();
    } finally {
      setIsMarkingAll(false);
    }
  };

  const handleNotificationDelete = async (notificationId: string) => {
    await deleteNotification(notificationId);
  };

  const toggleDropdown = () => {
    setIsOpen(!isOpen);
  };

  return (
    <>
      <button
        ref={buttonRef}
        onClick={toggleDropdown}
        className="relative p-2 rounded-md hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-colors focus:outline-none focus:ring-2 focus:ring-amber-500 dark:focus:ring-amber-400/40 focus:ring-offset-2"
        title={language === "ar" ? "الإشعارات" : NOTIFICATION_ACCESSIBILITY.bellButton}
        aria-label={
          language === "ar"
            ? `الإشعارات${unreadCount > 0 ? ` (${unreadCount} جديد)` : ""}`
            : `${NOTIFICATION_ACCESSIBILITY.bellButton}${
                unreadCount > 0 ? ` (${unreadCount} new)` : ""
              }`
        }
        aria-expanded={isOpen}
        aria-haspopup="dialog"
      >
        <Bell className="w-5 h-5 text-muted-foreground" />
        {unreadCount > 0 && (
          <span
            className={NOTIFICATION_STYLES.badge}
            aria-label={
              language === "ar"
                ? `${unreadCount} عدد الإشعارات غير المقروءة`
                : `${unreadCount} ${NOTIFICATION_ACCESSIBILITY.unreadBadge}`
            }
          >
            {unreadCount > NOTIFICATION_LIMITS.UNREAD_BADGE_MAX
              ? `${NOTIFICATION_LIMITS.UNREAD_BADGE_MAX}+`
              : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            {/* Overlay */}
            <motion.div
              className={NOTIFICATION_STYLES.overlay}
              onClick={() => setIsOpen(false)}
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            />

            {/* Modal */}
            <motion.div
              ref={containerRef}
              className={NOTIFICATION_STYLES.container}
              role="dialog"
              aria-label={language === "ar" ? "قائمة الإشعارات" : NOTIFICATION_ACCESSIBILITY.dropdown}
              aria-modal="true"
              initial={{ opacity: 0, scale: 0.95, y: -20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: -20 }}
              transition={{ duration: 0.2 }}
            >
              <NotificationHeader
                unreadCount={unreadCount}
                onClose={() => setIsOpen(false)}
                onMarkAllAsRead={handleMarkAllAsRead}
                isMarkingAll={isMarkingAll}
              />

              <NotificationList
                notifications={notifications as unknown as Notification[]}
                loading={loading}
                onNotificationClick={handleNotificationClick}
                onNotificationDelete={handleNotificationDelete}
              />

              {notifications.length > 0 && (
                <div className={NOTIFICATION_STYLES.footer}>
                  <button
                    onClick={() => setIsOpen(false)}
                    className="w-full py-2 text-base font-medium text-muted-foreground hover:text-slate-700 dark:hover:text-muted-foreground bg-amber-50/50 dark:bg-amber-500/50 hover:bg-amber-100/60 dark:hover:bg-amber-500/60 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-amber-500 dark:focus:ring-amber-400/40 focus:ring-offset-2"
                  >
                    {language === "ar" ? "اقفل" : "Close"}
                  </button>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
});
