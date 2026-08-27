import type { Notification } from '../types/database';

/**
 * Format time ago for notification timestamps
 */
export function formatTimeAgo(dateString: string, language?: string): string {
  const now = new Date();
  const date = new Date(dateString);
  const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));

  if (diffInMinutes < 1) return 'Just now';
  if (diffInMinutes < 60) return `${diffInMinutes}m ago`;

  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours}h ago`;

  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) return `${diffInDays}d ago`;

  return date.toLocaleDateString(language === 'ar' ? 'ar-EG' : 'en-US');
}

/**
 * Get notification icon based on type
 */
export function getNotificationIcon(type: string): string {
  const icons = {
    admin_submission: '📝',
    content_published: '📰',
    system: '⚙️',
  } as const;

  return icons[type as keyof typeof icons] || '🔔';
}

/**
 * Get notification priority level for styling
 */
export function getNotificationPriority(notification: Notification): 'high' | 'normal' {
  return notification.type === 'system' ? 'high' : 'normal';
}

/**
 * Check if notification should have special styling
 */
export function shouldHighlightNotification(notification: Notification): boolean {
  return !notification.read || notification.type === 'system';
}
