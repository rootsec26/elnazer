import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Bell, X, Check, Trash2, Settings, FileText, Newspaper, HelpCircle, Lock, Gift, BookOpen, AlertTriangle, Trophy, Clock, Sparkles, ExternalLink, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNotifications, Notification } from '../hooks/useNotificationsNew';
import { useLanguage } from '../contexts/LanguageContext';

interface NotificationBellProps {
  onNavigate: (page: string, id?: string) => void;
  onOpenSettings?: () => void;
  /** Sidebar mode: bare icon button + dropdown portaled to body, opening upward. */
  sidebar?: boolean;
}

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  summary: FileText,
  news: Newspaper,
  quiz: HelpCircle,
  appeal: AlertTriangle,
  secret_room: Lock,
  course: Gift,
  system: Sparkles,
  reminder: Clock,
  achievement: Trophy,
  security: AlertTriangle,
  welcome: Sparkles,
  default: Bell
};

const priorityColors: Record<string, { bg: string; text: string; border: string }> = {
  urgent: { bg: 'bg-red-100 dark:bg-red-500/15 dark:bg-red-500/15', text: 'text-red-700 dark:text-red-400 dark:text-red-400', border: 'border-red-200 dark:border-red-500/30 dark:border-red-500/30' },
  high: { bg: 'bg-orange-100 dark:bg-orange-500/15 dark:bg-orange-500/15', text: 'text-orange-700 dark:text-orange-400 dark:text-orange-400', border: 'border-orange-200 dark:border-orange-500/30 dark:border-orange-500/30' },
  normal: { bg: 'bg-amber-100 dark:bg-amber-500/15 dark:bg-amber-500/15', text: 'text-amber-700 dark:text-amber-400 dark:text-amber-400', border: 'border-amber-200 dark:border-amber-500/30 dark:border-amber-500/30' },
  low: { bg: 'bg-muted dark:bg-muted', text: 'text-muted-foreground dark:text-muted-foreground', border: 'border-border dark:border-border' }
};

export function NotificationBell({ onNavigate, onOpenSettings, sidebar = false }: NotificationBellProps) {
  const { language, t, dir } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ bottom: number; right: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { 
    notifications, 
    unreadCount, 
    loading, 
    markAsRead, 
    markAllAsRead, 
    deleteNotification,
    enableRealtime 
  } = useNotifications();

  // Enable realtime on mount
  useEffect(() => {
    enableRealtime();
  }, [enableRealtime]);

  // Close the portaled dropdown on scroll/resize so it never detaches from the bell
  useEffect(() => {
    if (!isOpen) return;
    const close = () => setIsOpen(false);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [isOpen]);

  // Close modal when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        buttonRef.current &&
        !containerRef.current.contains(event.target as Node) &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNotificationClick = async (notification: Notification) => {
    if (!notification.is_read) {
      await markAsRead(notification.id);
    }

    if (notification.action_url && notification.action_type === 'navigate') {
      // action_url is a full path (e.g. "/quiz-play/123"); split it into
      // page + id segments so the parent handler doesn't build "//..." routes
      const segments = notification.action_url.split('/').filter(Boolean);
      if (segments.length > 0) {
        onNavigate(segments[0], segments.length > 1 ? segments.slice(1).join('/') : undefined);
      }
      setIsOpen(false);
    } else if (notification.action_url && notification.action_type === 'external') {
      window.open(notification.action_url, '_blank');
    }
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return language === "ar" ? "دلوقتي" : "Just now";
    if (minutes < 60) return language === "ar" ? `منذ ${minutes} دقيقة` : `${minutes}m ago`;
    if (hours < 24) return language === "ar" ? `منذ ${hours} ساعة` : `${hours}h ago`;
    if (days < 7) return language === "ar" ? `منذ ${days} يوم` : `${days}d ago`;
    return date.toLocaleDateString(language === "ar" ? "ar-EG" : "en-US");
  };

  const getIcon = (iconType: string) => {
    const Icon = iconMap[iconType] || iconMap.default;
    return <Icon className="w-5 h-5" />;
  };

  return (
    <div className="relative">
      {/* Bell Button */}
      <button
        ref={buttonRef}
        onClick={() => {
          const next = !isOpen;
          if (next && sidebar && buttonRef.current) {
            const r = buttonRef.current.getBoundingClientRect();
            setMenuPos({
              bottom: window.innerHeight - r.top + 8,
              right: window.innerWidth - r.left + 8,
            });
          }
          setIsOpen(next);
        }}
        aria-label={language === "ar" ? "الإشعارات" : "Notifications"}
        className={
          sidebar
            ? "relative flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-amber-100/70 hover:text-amber-700 dark:hover:bg-white/10 dark:hover:text-amber-300"
            : "relative p-2.5 rounded-xl bg-card border border-border hover:border-amber-400/60 hover:text-amber-600 dark:hover:text-amber-400 text-muted-foreground transition-all duration-300 group dark:hover:text-amber-400"
        }
      >
        <Bell className={sidebar ? "w-5 h-5" : "w-5 h-5 group-hover:text-amber-600 dark:group-hover:text-amber-400 dark:group-hover:text-amber-400 transition-colors"} />

        {/* Unread Badge */}
        <AnimatePresence>
          {unreadCount > 0 && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              className="absolute -top-1 -end-1 min-w-[20px] h-5 bg-amber-500 text-white text-xs font-bold rounded-full flex items-center justify-center px-1.5"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Glow effect when unread */}
        {unreadCount > 0 && (
          <div className="absolute inset-0 rounded-xl bg-amber-400/20 animate-pulse" />
        )}
      </button>

      {(() => {
        const presence = (
          <AnimatePresence>
            {isOpen && (
          <motion.div
            ref={containerRef}
            initial={{ opacity: 0, scale: 0.95, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -8 }}
            transition={{ duration: 0.18 }}
            className={
              sidebar
                ? "fixed z-[80] w-[min(90vw,26rem)] rounded-2xl border border-amber-200/60 dark:border-amber-500/30 bg-card/95 dark:bg-popover/95 backdrop-blur-md shadow-xl dark:shadow-black/40"
                : "absolute left-1/2 top-full z-40 mt-3 w-[min(92vw,26rem)] -translate-x-1/2 rounded-2xl border border-amber-200/60 dark:border-amber-500/60 dark:border-amber-500/30 bg-card/95 dark:bg-popover/95 backdrop-blur-md shadow-xl dark:shadow-black/40 sm:start-auto sm:end-0 sm:translate-x-0"
            }
            style={sidebar && menuPos ? { bottom: menuPos.bottom, right: menuPos.right } : undefined}
          >
            <div className="max-h-[82vh] overflow-hidden rounded-2xl">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="w-full bg-card/95 dark:bg-popover/95"
              >
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-amber-100 dark:border-amber-500/20 bg-amber-50/50 dark:bg-amber-500/50 dark:bg-amber-500/5">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-500/15 dark:bg-amber-500/15 flex items-center justify-center">
                      <Bell className="w-4 h-4 text-amber-600 dark:text-amber-400 dark:text-amber-400" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-800 dark:text-foreground dark:text-foreground text-sm">{language === "ar" ? "الإشعارات" : "Notifications"}</h3>
                      {unreadCount > 0 && (
                        <p className="text-xs text-amber-600 dark:text-amber-400 dark:text-amber-400">
                          {language === "ar" ? `${unreadCount} مش مقروء` : `${unreadCount} unread`}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllAsRead}
                        className="p-2 text-slate-400 dark:text-muted-foreground hover:text-amber-600 dark:hover:text-amber-400 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/10 dark:hover:bg-amber-500/10 rounded-lg transition-colors"
                        title={language === "ar" ? "تحديد الكل كمقروء" : "Mark all as read"}
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    )}
                    {onOpenSettings && (
                      <button
                        onClick={() => {
                          setIsOpen(false);
                          onOpenSettings();
                        }}
                        className="p-2 text-slate-400 dark:text-muted-foreground hover:text-amber-600 dark:hover:text-amber-400 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/10 dark:hover:bg-amber-500/10 rounded-lg transition-colors"
                        title={language === "ar" ? "إعدادات الإشعارات" : "Notification Settings"}
                      >
                        <Settings className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => setIsOpen(false)}
                      className="p-2 text-slate-400 dark:text-muted-foreground hover:text-slate-600 dark:hover:text-muted-foreground dark:hover:text-foreground hover:bg-muted dark:hover:bg-muted rounded-lg transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Notifications List */}
                <div className="max-h-[70vh] overflow-y-auto">
                  {loading ? (
                    <div className="p-8 text-center">
                      <div className="w-8 h-8 border-2 border-amber-300 dark:border-amber-500/40 border-t-amber-500 rounded-full animate-spin mx-auto mb-3" />
                      <p className="text-muted-foreground dark:text-muted-foreground text-sm">{language === "ar" ? "بنحمّل..." : "Loading..."}</p>
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="p-8 text-center">
                      <div className="w-16 h-16 bg-amber-50 dark:bg-amber-500/10 dark:bg-amber-500/10 rounded-full flex items-center justify-center mx-auto mb-3">
                        <Bell className="w-8 h-8 text-amber-600 dark:text-amber-400 dark:text-amber-400" />
                      </div>
                      <p className="text-slate-600 dark:text-muted-foreground dark:text-muted-foreground text-sm">{language === "ar" ? "مفيش إشعارات" : "No notifications"}</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-amber-100/70 dark:divide-amber-500/15">
                      {notifications.map((notification) => {
                        const priorityStyle = priorityColors[notification.priority] || priorityColors.normal;
                        const IconComponent = () => getIcon(notification.icon_type);

                        return (
                          <motion.div
                            key={notification.id}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className={`group relative p-4 hover:bg-amber-50/60 dark:hover:bg-amber-500/60 dark:hover:bg-amber-500/5 transition-colors cursor-pointer ${
                              !notification.is_read ? 'bg-amber-50/80 dark:bg-amber-500/80 dark:bg-amber-500/10' : ''
                            }`}
                            onClick={() => handleNotificationClick(notification)}
                          >
                            <div className="flex gap-3">
                              {/* Icon */}
                              <div className={`w-10 h-10 rounded-xl ${priorityStyle.bg} border ${priorityStyle.border} flex items-center justify-center shrink-0`}>
                                <span className={priorityStyle.text}>
                                  <IconComponent />
                                </span>
                              </div>

                              {/* Content */}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-2">
                                  <h4 className={`font-semibold text-sm truncate ${
                                    notification.is_read ? 'text-slate-800 dark:text-foreground dark:text-foreground' : 'text-amber-600 dark:text-amber-400 dark:text-amber-400'
                                  }`}>
                                    {notification.title}
                                  </h4>
                                  <span className="text-xs text-slate-400 dark:text-muted-foreground dark:text-muted-foreground whitespace-nowrap shrink-0">
                                    {formatTime(notification.created_at)}
                                  </span>
                                </div>
                                <p className="text-muted-foreground dark:text-muted-foreground text-sm mt-1 line-clamp-2">
                                  {notification.message}
                                </p>

                                {/* Action indicator */}
                                {notification.action_url && (
                                  <div className="flex items-center gap-1 mt-2 text-amber-600 dark:text-amber-400 dark:text-amber-400 text-xs">
                                    <ExternalLink className="w-3 h-3" />
                                    <span>{language === "ar" ? "اضغط للعرض" : "Click to view"}</span>
                                    <ChevronRight className="w-3 h-3 rtl:-scale-x-100" />
                                  </div>
                                )}
                              </div>

                              {/* Delete button */}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteNotification(notification.id);
                                }}
                                className="opacity-0 group-hover:opacity-100 p-1.5 text-slate-400 dark:text-muted-foreground hover:text-red-600 dark:hover:text-red-400 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 dark:hover:bg-red-500/10 rounded-lg transition-all"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            {/* Unread indicator */}
                            {!notification.is_read && (
                              <div className="absolute top-4 start-2 w-2 h-2 bg-amber-500 rounded-full" />
                            )}
                          </motion.div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="px-4 py-3 border-t border-amber-100 dark:border-amber-500/20 bg-amber-50/40 dark:bg-amber-500/40 dark:bg-amber-500/5">
                  <button
                    onClick={() => {
                      setIsOpen(false);
                      onNavigate('notifications');
                    }}
                    className="w-full py-2 text-center text-amber-600 dark:text-amber-400 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-400 dark:hover:text-amber-300 text-sm font-medium bg-amber-50/50 dark:bg-amber-500/50 dark:bg-amber-500/10 hover:bg-amber-100/60 dark:hover:bg-amber-500/60 dark:hover:bg-amber-500/20 rounded-lg transition-colors"
                  >
                    {language === "ar" ? "عرض كل الإشعارات" : "View all notifications"}
                  </button>
                </div>
              </motion.div>
            </div>
          </motion.div>
            )}
          </AnimatePresence>
        );
        return sidebar ? createPortal(presence, document.body) : presence;
      })()}
    </div>
  );
}
