import { useState, useRef, useEffect } from 'react';
import { Bell, X, Check, Trash2, Settings, FileText, Newspaper, HelpCircle, Lock, Gift, BookOpen, AlertTriangle, Trophy, Clock, Sparkles, ExternalLink, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNotifications, Notification } from '../hooks/useNotificationsNew';

interface NotificationBellProps {
  onNavigate: (page: string, id?: string) => void;
  onOpenSettings?: () => void;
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
  urgent: { bg: 'bg-red-500/20', text: 'text-red-400', border: 'border-red-500/30' },
  high: { bg: 'bg-orange-500/20', text: 'text-orange-400', border: 'border-orange-500/30' },
  normal: { bg: 'bg-brand-gold/20', text: 'text-brand-gold', border: 'border-brand-gold/30' },
  low: { bg: 'bg-gray-500/20', text: 'text-gray-400', border: 'border-gray-500/30' }
};

export function NotificationBell({ onNavigate, onOpenSettings }: NotificationBellProps) {
  const [isOpen, setIsOpen] = useState(false);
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
      onNavigate(notification.action_url);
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

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString('en-US');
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
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2.5 rounded-xl bg-white border border-slate-200 hover:border-blue-400/60 hover:text-blue-600 text-slate-500 transition-all duration-300 group dark:bg-[#111111] dark:border-gray-800 dark:text-brand-gray dark:hover:border-brand-gold/50 dark:hover:text-brand-gold"
      >
        <Bell className="w-5 h-5 group-hover:text-blue-600 dark:group-hover:text-brand-gold transition-colors" />

        {/* Unread Badge */}
        <AnimatePresence>
          {unreadCount > 0 && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              className="absolute -top-1 -right-1 min-w-[20px] h-5 bg-brand-gold text-black text-xs font-bold rounded-full flex items-center justify-center px-1.5"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Glow effect when unread */}
        {unreadCount > 0 && (
          <div className="absolute inset-0 rounded-xl bg-brand-gold/20 animate-pulse" />
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            ref={containerRef}
            initial={{ opacity: 0, scale: 0.95, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -8 }}
            transition={{ duration: 0.18 }}
            className="absolute left-1/2 top-full z-[60] mt-3 w-[min(92vw,26rem)] -translate-x-1/2 rounded-3xl border border-gray-800 bg-[#111111] shadow-2xl shadow-black/50 sm:left-auto sm:right-0 sm:translate-x-0"
          >
            <div className="max-h-[82vh] overflow-hidden rounded-3xl">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="w-full bg-[#111111]"
              >
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800 bg-[#0a0a0a]">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-brand-gold/20 flex items-center justify-center">
                      <Bell className="w-4 h-4 text-brand-gold" />
                    </div>
                    <div>
                      <h3 className="font-bold text-white text-sm">Notifications</h3>
                      {unreadCount > 0 && (
                        <p className="text-xs text-brand-gold">{unreadCount} unread</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllAsRead}
                        className="p-2 text-brand-gray hover:text-brand-gold hover:bg-brand-gold/10 rounded-lg transition-colors"
                        title="Mark all as read"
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
                        className="p-2 text-brand-gray hover:text-brand-gold hover:bg-brand-gold/10 rounded-lg transition-colors"
                        title="Notification Settings"
                      >
                        <Settings className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => setIsOpen(false)}
                      className="p-2 text-brand-gray hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Notifications List */}
                <div className="max-h-[70vh] overflow-y-auto">
                  {loading ? (
                    <div className="p-8 text-center">
                      <div className="w-8 h-8 border-2 border-brand-gold/30 border-t-brand-gold rounded-full animate-spin mx-auto mb-3" />
                      <p className="text-brand-gray text-sm">Loading...</p>
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="p-8 text-center">
                      <div className="w-16 h-16 bg-gray-800/50 rounded-full flex items-center justify-center mx-auto mb-3">
                        <Bell className="w-8 h-8 text-gray-600" />
                      </div>
                      <p className="text-brand-gray text-sm">No notifications</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-800">
                      {notifications.map((notification) => {
                        const priorityStyle = priorityColors[notification.priority] || priorityColors.normal;
                        const IconComponent = () => getIcon(notification.icon_type);

                        return (
                          <motion.div
                            key={notification.id}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className={`group relative p-4 hover:bg-white/5 transition-colors cursor-pointer ${
                              !notification.is_read ? 'bg-brand-gold/5' : ''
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
                                    notification.is_read ? 'text-white' : 'text-brand-gold'
                                  }`}>
                                    {notification.title}
                                  </h4>
                                  <span className="text-xs text-brand-gray whitespace-nowrap shrink-0">
                                    {formatTime(notification.created_at)}
                                  </span>
                                </div>
                                <p className="text-brand-gray text-sm mt-1 line-clamp-2">
                                  {notification.message}
                                </p>

                                {/* Action indicator */}
                                {notification.action_url && (
                                  <div className="flex items-center gap-1 mt-2 text-brand-gold text-xs">
                                    <ExternalLink className="w-3 h-3" />
                                    <span>Click to view</span>
                                    <ChevronRight className="w-3 h-3" />
                                  </div>
                                )}
                              </div>

                              {/* Delete button */}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteNotification(notification.id);
                                }}
                                className="opacity-0 group-hover:opacity-100 p-1.5 text-brand-gray hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            {/* Unread indicator */}
                            {!notification.is_read && (
                              <div className="absolute top-4 left-2 w-2 h-2 bg-brand-gold rounded-full" />
                            )}
                          </motion.div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="px-4 py-3 border-t border-gray-800 bg-[#0a0a0a]">
                  <button
                    onClick={() => {
                      setIsOpen(false);
                      onNavigate('notifications');
                    }}
                    className="w-full py-2 text-center text-brand-gold hover:text-brand-gold-bright text-sm font-medium hover:bg-brand-gold/10 rounded-lg transition-colors"
                  >
                    View all notifications
                  </button>
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
