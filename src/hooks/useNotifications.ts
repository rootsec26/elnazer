import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { getCurrentUser } from '../lib/currentUser';
import { queryCache, cacheKeys, cacheTTL } from '../lib/queryCache';
import { useAuth } from '../contexts/AuthContext';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KNOWN_PLACEHOLDER_IDS = new Set(["temp_id", "temp-id", "placeholder", "new"]);

function isValidRelatedId(value: unknown): value is string {
  if (typeof value !== "string" || value.length === 0) return false;
  if (KNOWN_PLACEHOLDER_IDS.has(value.toLowerCase())) return false;
  // Accept either a valid UUID or any non-empty string (since column is now TEXT)
  return UUID_RE.test(value) || value.length >= 8;
}

/**
 * Resolves the admin/staff user ids WITHOUT selecting from `admins` directly.
 *
 * Querying `public.admins` from the client re-enters its own RLS policies and
 * was the source of:
 *   "infinite recursion detected in policy for relation admins"
 *
 * Uses the SECURITY DEFINER RPC `get_admin_user_ids()`
 * (supabase/migrations_manual/60_fix_admins_rls_infinite_recursion.sql).
 */
export async function fetchAdminUserIds(): Promise<string[]> {
  const { data, error } = await supabase.rpc("get_admin_user_ids");

  if (error) {
    throw new Error(
      `get_admin_user_ids failed: ${error.message}. ` +
        "Run supabase/migrations_manual/60_fix_admins_rls_infinite_recursion.sql in the Supabase SQL editor."
    );
  }

  return Array.isArray(data) ? (data as string[]) : [];
}

// Types matching the new database schema
export interface Notification {
  id: string;
  user_id: string;
  user_email: string;
  title: string;
  message: string;
  type: 'new_summary' | 'new_news' | 'new_quiz' | 'appeal_update' | 'secret_room_code' | 
        'course_enrollment' | 'system_update' | 'quiz_reminder' | 'achievement' | 
        'security_alert' | 'welcome' | 'custom';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  is_read: boolean;
  read_at: string | null;
  action_url: string | null;
  action_type: 'navigate' | 'external' | 'modal' | 'none';
  related_content_type: string | null;
  related_content_id: string | null;
  related_content_title: string | null;
  sender_id: string | null;
  sender_name: string | null;
  sender_role: string | null;
  icon_type: 'default' | 'summary' | 'news' | 'quiz' | 'appeal' | 'secret_room' | 
             'course' | 'system' | 'reminder' | 'achievement' | 'security' | 'welcome';
  image_url: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface NotificationPreferences {
  id: string;
  user_id: string;
  email_new_summary: boolean;
  email_new_news: boolean;
  email_new_quiz: boolean;
  email_appeal_update: boolean;
  email_secret_room_code: boolean;
  email_course_enrollment: boolean;
  email_system_update: boolean;
  email_quiz_reminder: boolean;
  push_new_summary: boolean;
  push_new_news: boolean;
  push_new_quiz: boolean;
  push_appeal_update: boolean;
  push_secret_room_code: boolean;
  push_course_enrollment: boolean;
  push_system_update: boolean;
  push_quiz_reminder: boolean;
  in_app_enabled: boolean;
  sound_enabled: boolean;
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
  quiet_hours_enabled: boolean;
  created_at: string;
  updated_at: string;
}

// Keep track of inflight requests per user to deduplicate simultaneous calls
const inflightRequests = new Map<string, Promise<Notification[]>>();

export function useNotifications() {
  const { session } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [realtimeEnabled, setRealtimeEnabled] = useState(false);
  const subscriptionRef = useRef<any>(null);

  // Fetch notifications with caching
  const fetchNotifications = async (skipCache = false) => {
    try {
      const { getCurrentUser } = await import('./useCurrentUser');
      const user = await getCurrentUser();
      if (!user) return;

      const cacheKey = cacheKeys.notifications(user.id);

      // Check cache first (unless skipping)
      if (!skipCache) {
        const cached = queryCache.get<Notification[]>(cacheKey);
        if (cached) {
          setNotifications(cached);
          setUnreadCount(cached.filter((n: Notification) => !n.is_read).length);
          setLoading(false);
          return;
        }
      }

      // If there's an inflight request for this user, wait for it
      if (inflightRequests.has(user.id)) {
        const data = await inflightRequests.get(user.id)!;
        setNotifications(data);
        setUnreadCount(data.filter((n: Notification) => !n.is_read).length);
        setLoading(false);
        return;
      }

      // Start a new request
      const request = (async () => {
        const { data, error } = await supabase
          .from('notifications')
          .select('id, user_id, title, message, type, priority, read, is_read, read_at, action_url, action_type, related_content_type, related_content_id, related_content_title, sender_id, sender_name, sender_role, icon_type, image_url, expires_at, created_at, updated_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(20);

        if (error) throw error;
        const mapped = (data || []).map((n: any) => ({
          ...n,
          is_read: n.read !== undefined ? n.read : n.is_read
        }));
        return mapped;
      })();

      inflightRequests.set(user.id, request);
      const notificationData = await request;

      setNotifications(notificationData);
      setUnreadCount(notificationData.filter((n: Notification) => !n.is_read).length);

      // Cache the result
      queryCache.set(cacheKey, notificationData, cacheTTL.notifications);
    } catch (error) {
      console.error('Error fetching notifications:', error);
    } finally {
      // Clear inflight request when done
      const user = await getCurrentUser();
      if (user) inflightRequests.delete(user.id);
      setLoading(false);
    }
  };

  // Update read status
  const markAsRead = async (notificationId: string) => {
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ read: true })
        .eq('id', notificationId);

      if (error) throw error;

      setNotifications(prev =>
        prev.map(n =>
          n.id === notificationId ? { ...n, is_read: true } : n
        )
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  // Mark all notifications as read
  const markAllAsRead = async () => {
    try {
      const { getCurrentUser } = await import('./useCurrentUser');
      const user = await getCurrentUser();
      if (!user) return;

      const { error } = await supabase
        .from('notifications')
        .update({ read: true })
        .eq('user_id', user.id);

      if (error) throw error;

      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  };

  // Delete notification
  const deleteNotification = async (notificationId: string) => {
    try {
      const { error } = await supabase
        .from('notifications')
        .delete()
        .eq('id', notificationId);

      if (error) throw error;

      const deletedNotification = notifications.find(n => n.id === notificationId);
      setNotifications(prev => prev.filter(n => n.id !== notificationId));

      if (deletedNotification && !deletedNotification.is_read) {
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
    } catch (error) {
      console.error('Error deleting notification:', error);
    }
  };

  // Create new notification
  const createNotification = useCallback(async (notification: any) => {
    try {
      const relatedId = notification.related_id !== undefined ? notification.related_id : null;
      if (relatedId !== null && !isValidRelatedId(relatedId)) {
        console.warn(`Blocked notification with invalid related_id: "${relatedId}"`);
        return null;
      }

      const dbNotification = {
        user_id: notification.user_id,
        title: notification.title,
        message: notification.message,
        type: notification.type,
        read: notification.read !== undefined ? notification.read : (notification.is_read !== undefined ? notification.is_read : false),
        related_id: relatedId,
        related_type: notification.related_type !== undefined ? notification.related_type : null
      };

      const { data, error } = await supabase
        .from('notifications')
        .insert([dbNotification])
        .select()
        .single();

      if (error) throw error;

      const mapped = {
        ...data,
        is_read: data.read !== undefined ? data.read : data.is_read
      };

      const { getCurrentUser } = await import('./useCurrentUser');
      const user = await getCurrentUser();
      if (user && mapped.user_id === user.id) {
        setNotifications(prev => [mapped, ...prev]);
        if (!mapped.is_read) {
          setUnreadCount(prev => prev + 1);
        }
      }

      return mapped;
    } catch (error) {
      console.error('Error creating notification:', error);
      throw error;
    }
  }, []);

  // Send notification to a specific user
  const notifyUser = useCallback(async (
    userId: string,
    title: string,
    message: string,
    type: Notification['type'],
    relatedId?: string,
    relatedType?: string
  ) => {
    try {
      const notification: any = {
        user_id: userId,
        title,
        message,
        type,
        related_id: relatedId,
        related_type: relatedType,
        is_read: false,
      };
      await createNotification(notification);
    } catch (error) {
      console.error('Error notifying user:', error);
    }
  }, [createNotification]);

  // Send notification to admins
  const notifyAdmins = useCallback(async (
    title: string,
    message: string,
    type: 'admin_submission' | 'content_published' | 'system',
    relatedId?: string,
    relatedType?: 'summary' | 'news' | 'appeal'
  ) => {
    try {
      // Admin ids come from a SECURITY DEFINER RPC - never read `admins`
      // directly from the client (avoids RLS infinite recursion).
      const adminIds = await fetchAdminUserIds();

      if (adminIds.length === 0) {
        console.warn('No admins found to notify');
        return;
      }

      // Validate related_id before dispatching
      const safeRelatedId = (relatedId !== undefined && isValidRelatedId(relatedId))
        ? relatedId
        : null;

      const notifications = adminIds.map((adminId: string) => ({
        user_id: adminId,
        title,
        message,
        type,
        related_id: safeRelatedId,
        related_type: relatedType,
        read: false
      }));

      const { error: insertError } = await supabase
        .from('notifications')
        .insert(notifications);

      if (insertError) throw insertError;

      console.log(`Notifications sent to ${adminIds.length} admins`);
    } catch (error) {
      console.error('Error notifying admins:', error);
    }
  }, []);

  // Send notification to all users (temporarily: send to admins only)
  const notifyAllUsers = useCallback(async (
    title: string,
    message: string,
    type: 'content_published' | 'system',
    relatedId?: string,
    relatedType?: 'summary' | 'news'
  ) => {
    try {
      // Temporarily: send notification to admins only (until we add users table)
      await notifyAdmins(title, message, type as any, relatedId, relatedType);
      console.log('Notification sent to admins (all users notification temporarily disabled)');
    } catch (error) {
      console.error('Error notifying all users:', error);
    }
  }, [notifyAdmins]);

  // Fetch notifications on mount only (no realtime subscription)
  useEffect(() => {
    // Only fetch when session is established (not null)
    if (session !== null) {
      fetchNotifications();
    }
  }, [session]);

  return {
    notifications,
    loading,
    unreadCount,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    createNotification,
    notifyAdmins,
    notifyAllUsers,
    notifyUser
  };
}
