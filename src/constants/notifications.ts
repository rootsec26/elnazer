/**
 * Notification type definitions and configurations
 */
export const NOTIFICATION_TYPES = {
  ADMIN_SUBMISSION: 'admin_submission',
  CONTENT_PUBLISHED: 'content_published',
  SYSTEM: 'system',
} as const;

export type NotificationType = typeof NOTIFICATION_TYPES[keyof typeof NOTIFICATION_TYPES];

/**
 * Notification styling configurations
 */
export const NOTIFICATION_STYLES = {
  container: 'fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 max-w-[calc(100vw-2rem)] bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-amber-200/60 z-50 overflow-hidden transition-all duration-300 ease-out',
  overlay: 'fixed inset-0 bg-black/40 z-40 transition-opacity duration-300',
  header: 'p-5 border-b border-amber-100/70 bg-amber-50/40',
  list: 'max-h-[32rem] overflow-y-auto custom-scrollbar',
  footer: 'p-4 border-t border-amber-100/70 text-center bg-amber-50/40',
  emptyState: 'p-12 text-center flex flex-col items-center justify-center gap-4',
  item: {
    base: 'p-5 mx-2 my-1 rounded-xl hover:bg-amber-50/70 cursor-pointer transition-all duration-200 border border-transparent hover:border-amber-200/60 group',
    unread: 'bg-amber-50/80 border-amber-200/60',
  },
  badge: 'absolute -top-1 -right-1 bg-gradient-to-br from-red-500 to-pink-600 text-white text-[10px] font-bold rounded-full h-5 w-5 flex items-center justify-center shadow-lg border-2 border-white dark:border-gray-900 animate-in zoom-in duration-300',
} as const;

/**
 * ARIA labels and accessibility text
 */
export const NOTIFICATION_ACCESSIBILITY = {
  dropdown: 'Notifications list',
  bellButton: 'Notifications',
  closeButton: 'Close notifications list',
  markAllRead: 'Mark all as read',
  deleteNotification: 'Delete notification',
  loading: 'Loading...',
  empty: 'No notifications',
  unreadBadge: 'Number of unread notifications',
} as const;

/**
 * Maximum notifications to display
 */
export const NOTIFICATION_LIMITS = {
  DISPLAY_MAX: 50,
  UNREAD_BADGE_MAX: 9,
} as const;
