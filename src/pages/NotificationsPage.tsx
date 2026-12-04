import { useState, useEffect } from 'react';
import { Bell, Check, CheckCheck, Trash2, Filter, ArrowLeft, Settings, X, FileText, Newspaper, HelpCircle, Lock, Gift, BookOpen, AlertTriangle, Trophy, Clock, Sparkles, Search } from 'lucide-react';
import { motion, AnimatePresence } from '@/lib/motion';
import { useNotifications, Notification } from '../hooks/useNotificationsNew';
import { useLanguage } from '../contexts/LanguageContext';

interface NotificationsPageProps {
  onBack: () => void;
  onNavigate: (page: string, id?: string) => void;
}

type FilterType = 'all' | 'unread' | 'read' | 'high_priority';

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
  urgent: { bg: 'bg-red-100 dark:bg-red-500/15', text: 'text-red-700 dark:text-red-400', border: 'border-red-200 dark:border-red-500/30' },
  high: { bg: 'bg-orange-100 dark:bg-orange-500/15', text: 'text-orange-700 dark:text-orange-400', border: 'border-orange-200 dark:border-orange-500/30' },
  normal: { bg: 'bg-blue-100 dark:bg-blue-500/15', text: 'text-blue-700 dark:text-blue-400', border: 'border-blue-200 dark:border-blue-500/30' },
  low: { bg: 'bg-muted', text: 'text-muted-foreground', border: 'border-border' }
};

export function NotificationsPage({ onBack, onNavigate }: NotificationsPageProps) {
  const { language, t, dir } = useLanguage();
  const [filter, setFilter] = useState<FilterType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  
  const { 
    notifications, 
    unreadCount, 
    loading, 
    preferences,
    markAsRead, 
    markAllAsRead, 
    deleteNotification,
    updatePreferences,
    enableRealtime
  } = useNotifications();

  // Enable realtime
  useEffect(() => {
    enableRealtime();
  }, [enableRealtime]);

  // Filter notifications
  const filteredNotifications = notifications.filter(notification => {
    // Filter by type
    if (filter === 'unread') return !notification.is_read;
    if (filter === 'read') return notification.is_read;
    if (filter === 'high_priority') return notification.priority === 'urgent' || notification.priority === 'high';
    
    // Filter by search
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      return (
        notification.title.toLowerCase().includes(query) ||
        notification.message.toLowerCase().includes(query)
      );
    }
    
    return true;
  });

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return language === 'ar' ? 'دلوقتي' : 'Just now';
    if (minutes < 60) {
      if (language === 'ar') {
        if (minutes === 1) return 'قبل دقيقة واحدة';
        if (minutes === 2) return 'قبل دقيقتين';
        if (minutes <= 10) return `قبل ${minutes} دقائق`;
        return `قبل ${minutes} دقيقة`;
      }
      return `${minutes}m ago`;
    }
    if (hours < 24) {
      if (language === 'ar') {
        if (hours === 1) return 'قبل ساعة واحدة';
        if (hours === 2) return 'قبل ساعتين';
        if (hours <= 10) return `قبل ${hours} ساعات`;
        return `قبل ${hours} ساعة`;
      }
      return `${hours}h ago`;
    }
    if (days < 7) {
      if (language === 'ar') {
        if (days === 1) return 'قبل يوم واحد';
        if (days === 2) return 'قبل يومين';
        if (days <= 10) return `قبل ${days} أيام`;
        return `قبل ${days} يوم`;
      }
      return `${days}d ago`;
    }
    return date.toLocaleDateString(language === 'ar' ? 'ar-EG' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  };

  const getIcon = (iconType: string) => {
    const Icon = iconMap[iconType] || iconMap.default;
    return <Icon className="w-5 h-5" />;
  };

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
    } else if (notification.action_url && notification.action_type === 'external') {
      window.open(notification.action_url, '_blank');
    }
  };

  const filterLabels: Record<string, string> = {
    all: language === 'ar' ? 'الكل' : 'All',
    unread: language === 'ar' ? 'غير المقروءة' : 'Unread',
    read: language === 'ar' ? 'المقروءة' : 'Read',
    high_priority: language === 'ar' ? 'المهمة' : 'Important',
  };

  const priorityLabels: Record<string, string> = {
    urgent: language === 'ar' ? 'عاجل' : 'Urgent',
    high: language === 'ar' ? 'عالية' : 'High',
    normal: language === 'ar' ? 'عادية' : 'Normal',
    low: language === 'ar' ? 'منخفضة' : 'Low',
  };

  const emailNotificationLabels: Record<string, string> = {
    email_new_summary: language === 'ar' ? 'ملخصات جديدة' : 'New summaries',
    email_new_news: language === 'ar' ? 'أخبار المنصة' : 'Platform news',
    email_new_quiz: language === 'ar' ? 'اختبارات جديدة' : 'New quizzes',
    email_secret_room_code: language === 'ar' ? 'أكواد الغرف السرية' : 'Secret room codes',
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-blue-50/20 dark:bg-blue-500/20 border border-blue-100/50 rounded-3xl p-4 sm:p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="p-2 rounded-xl bg-card border border-border text-slate-600 dark:text-muted-foreground hover:border-blue-300 dark:hover:border-blue-500/40 hover:bg-blue-50 dark:hover:bg-blue-500/10 hover:text-blue-700 dark:hover:text-blue-400 shadow-sm dark:shadow-none transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-slate-800 dark:text-foreground flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 shadow-md shadow-sky-500/30">
                <Bell className="w-5 h-5 text-white" />
              </span>
              {language === 'ar' ? 'الإشعارات' : 'Notifications'}
            </h1>
            <p className="text-muted-foreground text-sm">
              {unreadCount > 0 
                ? (language === 'ar' ? `${unreadCount} إشعارات مش مقروءة` : `${unreadCount} unread notification${unreadCount > 1 ? 's' : ''}`)
                : (language === 'ar' ? 'تم قراءة كل الإشعارات' : 'All notifications read')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button
              onClick={markAllAsRead}
              className="flex items-center gap-2 px-4 py-2 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 rounded-xl text-blue-700 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-500/15 transition-colors"
            >
              <CheckCheck className="w-4 h-4" />
               <span className="hidden sm:inline">{language === 'ar' ? 'تحديد الكل كمقروء' : 'Mark all as read'}</span>
            </button>
          )}
          <button
            onClick={() => setShowSettings(true)}
            className="p-2 rounded-xl bg-card border border-border text-slate-600 dark:text-muted-foreground hover:border-blue-300 dark:hover:border-blue-500/40 hover:bg-blue-50 dark:hover:bg-blue-500/10 hover:text-blue-700 dark:hover:text-blue-400 shadow-sm dark:shadow-none transition-colors"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 dark:text-muted-foreground" />
          <input
            type="text"
            placeholder={language === 'ar' ? 'البحث عن الإشعارات...' : 'Search notifications...'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-card border border-border rounded-xl text-slate-800 dark:text-foreground placeholder:text-slate-400 dark:placeholder:text-muted-foreground focus:border-blue-400 focus:outline-none"
          />
        </div>
        
        <div className="flex gap-2 overflow-x-auto pb-2 sm:pb-0">
          {[
            { id: 'all', count: notifications.length },
            { id: 'unread', count: unreadCount },
            { id: 'read', count: notifications.length - unreadCount },
            { id: 'high_priority', count: notifications.filter(n => n.priority === 'urgent' || n.priority === 'high').length }
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id as FilterType)}
              className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors ${
                filter === f.id
                  ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white font-semibold shadow-md shadow-sky-500/25'
                  : 'bg-card text-slate-600 dark:text-muted-foreground border border-border hover:bg-slate-50 dark:hover:bg-muted'
              }`}
            >
              {filterLabels[f.id]}
              <span className="mr-1.5 text-xs opacity-70">({f.count})</span>
            </button>
          ))}
        </div>
      </div>

      {/* Notifications List */}
      <div className="space-y-3">
        {loading ? (
          <div className="p-12 text-center bg-card/80 border border-blue-100/80 shadow-sm dark:shadow-none rounded-3xl">
            <div className="w-12 h-12 border-2 border-blue-300 dark:border-blue-500/40 border-t-blue-500 rounded-full animate-spin mx-auto mb-4" />
            <p className="text-muted-foreground">{language === 'ar' ? 'بنحمّل الإشعارات...' : 'Loading notifications...'}</p>
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="p-12 text-center bg-card/80 border border-blue-100/80 shadow-sm dark:shadow-none rounded-3xl">
            <div className="w-20 h-20 bg-blue-50 dark:bg-blue-500/10 border border-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Bell className="w-10 h-10 text-blue-500 dark:text-blue-400" />
            </div>
            <h3 className="text-lg font-semibold text-slate-700 dark:text-muted-foreground mb-2">
              {searchQuery 
                ? (language === 'ar' ? 'مفيش نتائج بحث' : 'No search results')
                : (language === 'ar' ? 'مفيش إشعارات' : 'No notifications')}
            </h3>
            <p className="text-slate-400 dark:text-muted-foreground text-sm">
              {searchQuery 
                ? (language === 'ar' ? 'جرّب كلمات بحث مختلفة' : 'Try different search terms')
                : (language === 'ar' ? 'هتظهر الإشعارات الجديدة هنا' : 'New notifications will appear here')}
            </p>
          </div>
        ) : (
          filteredNotifications.map((notification, index) => {
            const priorityStyle = priorityColors[notification.priority] || priorityColors.normal;
            const IconComponent = () => getIcon(notification.icon_type);

            return (
              <motion.div
                key={notification.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className={`group relative p-5 bg-card border rounded-xl transition-all cursor-pointer ${
                  !notification.is_read 
                    ? 'border-blue-300 dark:border-blue-500/40 shadow-md shadow-blue-100' 
                    : 'border-border hover:border-blue-300 dark:hover:border-blue-500/40'
                }`}
                onClick={() => handleNotificationClick(notification)}
              >
                {!notification.is_read && (
                  <span className="absolute inset-y-3 start-1 w-1 rounded-full bg-gradient-to-b from-sky-400 to-blue-600" aria-hidden="true" />
                )}
                <div className="flex gap-4">
                  {/* Icon */}
                  <div className={`w-12 h-12 rounded-xl ${priorityStyle.bg} border ${priorityStyle.border} flex items-center justify-center shrink-0`}>
                    <span className={priorityStyle.text}>
                      <IconComponent />
                    </span>
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className={`font-bold text-lg ${
                            notification.is_read ? 'text-slate-800 dark:text-foreground' : 'text-blue-600 dark:text-blue-400'
                          }`}>
                            {notification.title}
                          </h3>
                          {!notification.is_read && (
                            <span className="px-2 py-0.5 bg-gradient-to-r from-sky-500 to-blue-600 text-white text-xs font-bold rounded-full shadow-sm shadow-sky-500/30">
                              {language === 'ar' ? 'جديد' : 'New'}
                            </span>
                          )}
                          <span className={`px-2 py-0.5 text-xs rounded-full border ${priorityStyle.border} ${priorityStyle.text}`}>
                            {priorityLabels[notification.priority] || priorityLabels.normal}
                          </span>
                        </div>
                        
                        <p className="text-muted-foreground mt-2 leading-relaxed">
                          {notification.message}
                        </p>

                        {/* Meta info */}
                        <div className="flex items-center gap-4 mt-3 text-sm text-slate-400 dark:text-muted-foreground">
                          <span>{formatTime(notification.created_at)}</span>
                          {notification.sender_name && (
                            <span>{language === 'ar' ? 'من: ' : 'From: '}{notification.sender_name}</span>
                          )}
                          {notification.related_content_title && (
                            <span className="text-blue-600 dark:text-blue-400">
                              {language === 'ar' ? 'متعلق بـ: ' : 'Related to: '}{notification.related_content_title}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex flex-col gap-2">
                        {!notification.is_read && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              markAsRead(notification.id);
                            }}
                            className="p-2 text-slate-400 dark:text-muted-foreground hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10 rounded-lg transition-colors"
                            title={language === 'ar' ? 'تحديد كمقروء' : 'Mark as read'}
                          >
                            <Check className="w-5 h-5" />
                          </button>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteNotification(notification.id);
                          }}
                          className="p-2 text-slate-400 dark:text-muted-foreground hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg transition-colors"
                          title={language === 'ar' ? 'حذف' : 'Delete'}
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })
        )}
      </div>

      {/* Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
            onClick={() => setShowSettings(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-card border border-blue-200/60 dark:border-blue-500/60 rounded-2xl shadow-2xl dark:shadow-none max-w-md w-full max-h-[90vh] overflow-hidden"
            >
              {/* Header */}
              <div className="flex items-center justify-between p-4 border-b border-blue-100">
                <h3 className="text-lg font-bold text-slate-800 dark:text-foreground flex items-center gap-2">
                   <Settings className="w-5 h-5 text-blue-500 dark:text-blue-400" />
                   {language === 'ar' ? 'إعدادات الإشعارات' : 'Notification Settings'}
                </h3>
                <button
                  onClick={() => setShowSettings(false)}
                  className="p-2 hover:bg-muted rounded-lg transition-colors"
                >
                  <X className="w-5 h-5 text-slate-400 dark:text-muted-foreground" />
                </button>
              </div>

              {/* Settings Content */}
              <div className="p-4 max-h-[60vh] overflow-y-auto space-y-6">
                {/* In-App Notifications */}
                <div className="flex items-center justify-between p-3 bg-blue-50/60 dark:bg-blue-500/60 border border-blue-100/60 rounded-xl">
                  <div>
                     <p className="font-medium text-slate-800 dark:text-foreground">{language === 'ar' ? 'إشعارات التطبيق' : 'In-App Notifications'}</p>
                     <p className="text-sm text-muted-foreground">{language === 'ar' ? 'عرض الإشعارات المنبثقة' : 'Show popup notifications'}</p>
                  </div>
                  <button
                    onClick={() => updatePreferences({ in_app_enabled: !preferences?.in_app_enabled })}
                    className={`w-12 h-6 rounded-full transition-colors relative ${
                      preferences?.in_app_enabled ? 'bg-blue-500' : 'bg-slate-300 dark:bg-white/15'
                    }`}
                  >
                    <span className={`absolute top-1 w-4 h-4 rounded-full bg-card transition-all ${
                      preferences?.in_app_enabled ? 'left-7' : 'left-1'
                    }`} />
                  </button>
                </div>

                {/* Sound */}
                <div className="flex items-center justify-between p-3 bg-blue-50/60 dark:bg-blue-500/60 border border-blue-100/60 rounded-xl">
                  <div>
                     <p className="font-medium text-slate-800 dark:text-foreground">{language === 'ar' ? 'صوت التنبيه' : 'Notification Sound'}</p>
                     <p className="text-sm text-muted-foreground">{language === 'ar' ? 'تشغيل صوت عند وصول إشعار جديد' : 'Play sound when a new notification arrives'}</p>
                  </div>
                  <button
                    onClick={() => updatePreferences({ sound_enabled: !preferences?.sound_enabled })}
                    className={`w-12 h-6 rounded-full transition-colors relative ${
                      preferences?.sound_enabled ? 'bg-blue-500' : 'bg-slate-300 dark:bg-white/15'
                    }`}
                  >
                    <span className={`absolute top-1 w-4 h-4 rounded-full bg-card transition-all ${
                      preferences?.sound_enabled ? 'left-7' : 'left-1'
                    }`} />
                  </button>
                </div>

                {/* Email Notifications */}
                <div className="space-y-3">
                   <h4 className="font-semibold text-blue-600 dark:text-blue-400">{language === 'ar' ? 'إشعارات البريد الإلكتروني' : 'Email Notifications'}</h4>
                   {[
                     { key: 'email_new_summary', label: 'email_new_summary' },
                     { key: 'email_new_news', label: 'email_new_news' },
                     { key: 'email_new_quiz', label: 'email_new_quiz' },
                     { key: 'email_secret_room_code', label: 'email_secret_room_code' },
                  ].map((item) => (
                    <div key={item.key} className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-muted-foreground">{emailNotificationLabels[item.key] || item.label}</span>
                      <input
                        type="checkbox"
                        checked={preferences?.[item.key as keyof typeof preferences] as boolean || false}
                        onChange={(e) => updatePreferences({ [item.key]: e.target.checked })}
                        className="w-5 h-5 rounded border-slate-300 dark:border-white/15 text-blue-500 dark:text-blue-400 focus:ring-blue-400 bg-card"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 border-t border-blue-100">
                <button
                  onClick={() => setShowSettings(false)}
                  className="w-full py-3 bg-blue-500 text-white font-bold rounded-xl hover:bg-blue-600 transition-colors"
                >
                   {language === 'ar' ? 'تم' : 'Done'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </div>
  );
}

export default NotificationsPage;
