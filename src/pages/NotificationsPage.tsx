import { useState, useEffect } from 'react';
import { Bell, Check, CheckCheck, Trash2, Filter, ArrowLeft, Settings, X, FileText, Newspaper, HelpCircle, Lock, Gift, BookOpen, AlertTriangle, Trophy, Clock, Sparkles, Search } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNotifications, Notification } from '../hooks/useNotificationsNew';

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

const priorityColors: Record<string, { bg: string; text: string; border: string; label: string }> = {
  urgent: { bg: 'bg-red-500/20', text: 'text-red-400', border: 'border-red-500/30', label: 'Urgent' },
  high: { bg: 'bg-orange-500/20', text: 'text-orange-400', border: 'border-orange-500/30', label: 'High' },
  normal: { bg: 'bg-brand-gold/20', text: 'text-brand-gold', border: 'border-brand-gold/30', label: 'Normal' },
  low: { bg: 'bg-gray-500/20', text: 'text-gray-400', border: 'border-gray-500/30', label: 'Low' }
};

export function NotificationsPage({ onBack, onNavigate }: NotificationsPageProps) {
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

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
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
      onNavigate(notification.action_url);
    } else if (notification.action_url && notification.action_type === 'external') {
      window.open(notification.action_url, '_blank');
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="p-2 rounded-xl bg-[#111111] border border-gray-800 hover:border-brand-gold/50 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-brand-gray" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <Bell className="w-6 h-6 text-brand-gold" />
              Notifications
            </h1>
            <p className="text-brand-gray text-sm">
              {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount > 1 ? 's' : ''}` : 'All notifications read'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button
              onClick={markAllAsRead}
              className="flex items-center gap-2 px-4 py-2 bg-brand-gold/10 border border-brand-gold/30 rounded-xl text-brand-gold hover:bg-brand-gold/20 transition-colors"
            >
              <CheckCheck className="w-4 h-4" />
               <span className="hidden sm:inline">Mark all as read</span>
            </button>
          )}
          <button
            onClick={() => setShowSettings(true)}
            className="p-2 rounded-xl bg-[#111111] border border-gray-800 hover:border-brand-gold/50 transition-colors"
          >
            <Settings className="w-5 h-5 text-brand-gray" />
          </button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-brand-gray" />
          <input
            type="text"
            placeholder="Search notifications..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-[#111111] border border-gray-800 rounded-xl text-white placeholder-brand-gray focus:border-brand-gold focus:outline-none"
          />
        </div>
        
        <div className="flex gap-2 overflow-x-auto pb-2 sm:pb-0">
          {[
            { id: 'all', label: 'All', count: notifications.length },
            { id: 'unread', label: 'Unread', count: unreadCount },
            { id: 'read', label: 'Read', count: notifications.length - unreadCount },
            { id: 'high_priority', label: 'Important', count: notifications.filter(n => n.priority === 'urgent' || n.priority === 'high').length }
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id as FilterType)}
              className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors ${
                filter === f.id
                  ? 'bg-brand-gold text-black'
                  : 'bg-[#111111] border border-gray-800 text-brand-gray hover:text-white'
              }`}
            >
              {f.label}
              <span className="mr-1.5 text-xs opacity-70">({f.count})</span>
            </button>
          ))}
        </div>
      </div>

      {/* Notifications List */}
      <div className="space-y-3">
        {loading ? (
          <div className="p-12 text-center bg-[#111111] border border-gray-800 rounded-2xl">
            <div className="w-12 h-12 border-2 border-brand-gold/30 border-t-brand-gold rounded-full animate-spin mx-auto mb-4" />
            <p className="text-brand-gray">Loading notifications...</p>
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="p-12 text-center bg-[#111111] border border-gray-800 rounded-2xl">
            <div className="w-20 h-20 bg-gray-800/50 rounded-full flex items-center justify-center mx-auto mb-4">
              <Bell className="w-10 h-10 text-gray-600" />
            </div>
            <h3 className="text-lg font-semibold text-white mb-2">
              {searchQuery ? 'No search results' : 'No notifications'}
            </h3>
            <p className="text-brand-gray text-sm">
              {searchQuery ? 'Try different search terms' : 'New notifications will appear here'}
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
                className={`group relative p-5 bg-[#111111] border rounded-xl transition-all cursor-pointer ${
                  !notification.is_read 
                    ? 'border-brand-gold/30 shadow-lg shadow-brand-gold/5' 
                    : 'border-gray-800 hover:border-gray-700'
                }`}
                onClick={() => handleNotificationClick(notification)}
              >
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
                            notification.is_read ? 'text-white' : 'text-brand-gold'
                          }`}>
                            {notification.title}
                          </h3>
                          {!notification.is_read && (
                            <span className="px-2 py-0.5 bg-brand-gold text-black text-xs font-bold rounded-full">
                              New
                            </span>
                          )}
                          <span className={`px-2 py-0.5 text-xs rounded-full border ${priorityStyle.border} ${priorityStyle.text}`}>
                            {priorityStyle.label}
                          </span>
                        </div>
                        
                        <p className="text-brand-gray mt-2 leading-relaxed">
                          {notification.message}
                        </p>

                        {/* Meta info */}
                        <div className="flex items-center gap-4 mt-3 text-sm text-brand-gray">
                          <span>{formatTime(notification.created_at)}</span>
                          {notification.sender_name && (
                            <span>From: {notification.sender_name}</span>
                          )}
                          {notification.related_content_title && (
                            <span className="text-brand-gold">
                              Related to: {notification.related_content_title}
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
                            className="p-2 text-brand-gray hover:text-brand-gold hover:bg-brand-gold/10 rounded-lg transition-colors"
                            title="Mark as read"
                          >
                            <Check className="w-5 h-5" />
                          </button>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteNotification(notification.id);
                          }}
                          className="p-2 text-brand-gray hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                          title="Delete"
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
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
            onClick={() => setShowSettings(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#111111] border border-gray-800 rounded-2xl max-w-md w-full max-h-[90vh] overflow-hidden"
            >
              {/* Header */}
              <div className="flex items-center justify-between p-4 border-b border-gray-800">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                   <Settings className="w-5 h-5 text-brand-gold" />
                   Notification Settings
                </h3>
                <button
                  onClick={() => setShowSettings(false)}
                  className="p-2 hover:bg-white/5 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5 text-brand-gray" />
                </button>
              </div>

              {/* Settings Content */}
              <div className="p-4 max-h-[60vh] overflow-y-auto space-y-6">
                {/* In-App Notifications */}
                <div className="flex items-center justify-between p-3 bg-[#0a0a0a] rounded-xl">
                  <div>
                     <p className="font-medium text-white">In-App Notifications</p>
                     <p className="text-sm text-brand-gray">Show popup notifications</p>
                  </div>
                  <button
                    onClick={() => updatePreferences({ in_app_enabled: !preferences?.in_app_enabled })}
                    className={`w-12 h-6 rounded-full transition-colors relative ${
                      preferences?.in_app_enabled ? 'bg-brand-gold' : 'bg-gray-700'
                    }`}
                  >
                    <span className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${
                      preferences?.in_app_enabled ? 'left-7' : 'left-1'
                    }`} />
                  </button>
                </div>

                {/* Sound */}
                <div className="flex items-center justify-between p-3 bg-[#0a0a0a] rounded-xl">
                  <div>
                     <p className="font-medium text-white">Notification Sound</p>
                     <p className="text-sm text-brand-gray">Play sound when a new notification arrives</p>
                  </div>
                  <button
                    onClick={() => updatePreferences({ sound_enabled: !preferences?.sound_enabled })}
                    className={`w-12 h-6 rounded-full transition-colors relative ${
                      preferences?.sound_enabled ? 'bg-brand-gold' : 'bg-gray-700'
                    }`}
                  >
                    <span className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${
                      preferences?.sound_enabled ? 'left-7' : 'left-1'
                    }`} />
                  </button>
                </div>

                {/* Email Notifications */}
                <div className="space-y-3">
                   <h4 className="font-semibold text-brand-gold">Email Notifications</h4>
                   {[
                     { key: 'email_new_summary', label: 'New summaries' },
                     { key: 'email_new_news', label: 'Platform news' },
                     { key: 'email_new_quiz', label: 'New quizzes' },
                     { key: 'email_secret_room_code', label: 'Secret room codes' },
                  ].map((item) => (
                    <div key={item.key} className="flex items-center justify-between">
                      <span className="text-brand-gray">{item.label}</span>
                      <input
                        type="checkbox"
                        checked={preferences?.[item.key as keyof typeof preferences] as boolean || false}
                        onChange={(e) => updatePreferences({ [item.key]: e.target.checked })}
                        className="w-5 h-5 rounded border-gray-600 text-brand-gold focus:ring-brand-gold bg-[#0a0a0a]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 border-t border-gray-800">
                <button
                  onClick={() => setShowSettings(false)}
                  className="w-full py-3 bg-brand-gold text-black font-bold rounded-xl hover:bg-brand-gold-bright transition-colors"
                >
                   Done
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default NotificationsPage;
