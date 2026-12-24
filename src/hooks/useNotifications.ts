import { useState, useEffect, useCallback, useRef } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { useAuthUser } from './useAuthUser';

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
  icon_type: string;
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

export interface CreateNotificationInput {
  user_id: string;
  title: string;
  message: string;
  type: Notification['type'];
  priority?: Notification['priority'];
  action_url?: string;
  action_type?: Notification['action_type'];
  related_content_type?: string;
  related_content_id?: string;
  related_content_title?: string;
  sender_id?: string;
  sender_name?: string;
  icon_type?: string;
  image_url?: string;
  expires_at?: string;
}

export function useNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [realtimeEnabled, setRealtimeEnabled] = useState(false);
  const subscriptionRef = useRef<any>(null);
  const userIdRef = useRef<string | null>(null);
  const { user: authUser } = useAuthUser();

  // Fetch notifications
  const fetchNotifications = useCallback(async (limit = 50) => {
    try {
      if (!authUser) {
        setNotifications([]);
        setUnreadCount(0);
        setLoading(false);
        return;
      }

      userIdRef.current = authUser.id;

      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', authUser.id)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;

      const notifs = data || [];
      setNotifications(notifs);
      setUnreadCount(notifs.filter((n: Notification) => !n.is_read).length);
    } catch (error) {
      console.error('Error fetching notifications:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch unread count only (lighter)
  const fetchUnreadCount = useCallback(async () => {
    try {
      if (!authUser) return;

      const { data, error } = await supabase.rpc('get_unread_notification_count');

      if (error) throw error;

      setUnreadCount(data || 0);
    } catch (error) {
      console.error('Error fetching unread count:', error);
    }
  }, [authUser]);

  // Fetch user preferences
  const fetchPreferences = useCallback(async () => {
    try {
      if (!authUser) return;

      const { data, error } = await supabase
        .from('notification_preferences')
        .select('*')
        .eq('user_id', authUser.id)
        .maybeSingle();

      if (error) throw error;

      setPreferences(data || null);
    } catch (error) {
      console.error('Error fetching preferences:', error);
    }
  }, [authUser]);

  // Update preferences
  const updatePreferences = useCallback(async (updates: Partial<NotificationPreferences>) => {
    try {
      if (!authUser) return;

      const { data, error } = await supabase
        .from('notification_preferences')
        .upsert({
          user_id: authUser.id,
          ...preferences,
          ...updates,
          updated_at: new Date().toISOString()
        })
        .select()
        .maybeSingle();

      if (error) throw error;

      setPreferences(data);
      return data;
    } catch (error) {
      console.error('Error updating preferences:', error);
      throw error;
    }
  }, [authUser, preferences]);

  // Mark single notification as read
  const markAsRead = useCallback(async (notificationId: string) => {
    try {
      const { error } = await supabase.rpc('mark_notification_read', {
        notification_id: notificationId
      });

      if (error) throw error;

      setNotifications(prev =>
        prev.map(n =>
          n.id === notificationId ? { ...n, is_read: true, read_at: new Date().toISOString() } : n
        )
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  }, []);

  // Mark all notifications as read
  const markAllAsRead = useCallback(async () => {
    try {
      const { error } = await supabase.rpc('mark_all_notifications_read');

      if (error) throw error;

      setNotifications(prev => prev.map(n => ({ ...n, is_read: true, read_at: new Date().toISOString() })));
      setUnreadCount(0);
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  }, []);

  // Delete notification
  const deleteNotification = useCallback(async (notificationId: string) => {
    try {
      const { error } = await supabase
        .from('notifications')
        .delete()
        .eq('id', notificationId);

      if (error) throw error;

      const deleted = notifications.find(n => n.id === notificationId);
      setNotifications(prev => prev.filter(n => n.id !== notificationId));

      if (deleted && !deleted.is_read) {
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
    } catch (error) {
      console.error('Error deleting notification:', error);
    }
  }, [notifications]);

  // Create notification (admin function)
  const createNotification = useCallback(async (input: CreateNotificationInput) => {
    try {
      const { data, error } = await supabase.rpc('create_notification', {
        p_user_id: input.user_id,
        p_title: input.title,
        p_message: input.message,
        p_type: input.type,
        p_priority: input.priority || 'normal',
        p_action_url: input.action_url || null,
        p_action_type: input.action_type || 'navigate',
        p_related_content_type: input.related_content_type || null,
        p_related_content_id: input.related_content_id || null,
        p_related_content_title: input.related_content_title || null,
        p_sender_id: input.sender_id || null,
        p_sender_name: input.sender_name || null,
        p_icon_type: input.icon_type || 'default',
        p_image_url: input.image_url || null
      });

      if (error) throw error;

      return data;
    } catch (error) {
      console.error('Error creating notification:', error);
      throw error;
    }
  }, []);

  // Send bulk notifications (admin function)
  const sendBulkNotifications = useCallback(async (
    userIds: string[],
    title: string,
    message: string,
    type: Notification['type'],
    priority?: Notification['priority'],
    actionUrl?: string
  ) => {
    try {
      const { data, error } = await supabase.rpc('send_bulk_notification', {
        p_user_ids: userIds,
        p_title: title,
        p_message: message,
        p_type: type,
        p_priority: priority || 'normal',
        p_action_url: actionUrl || null
      });

      if (error) throw error;

      return data;
    } catch (error) {
      console.error('Error sending bulk notifications:', error);
      throw error;
    }
  }, []);

  // Notify all active students (admin function)
  const notifyAllStudents = useCallback(async (
    title: string,
    message: string,
    type: Notification['type'],
    priority?: Notification['priority'],
    actionUrl?: string,
    senderName?: string
  ) => {
    try {
      const { data, error } = await supabase.rpc('notify_all_active_students', {
        p_title: title,
        p_message: message,
        p_type: type,
        p_priority: priority || 'normal',
        p_action_url: actionUrl || null,
        p_sender_name: senderName || null
      });

      if (error) throw error;

      return data;
    } catch (error) {
      console.error('Error notifying all students:', error);
      throw error;
    }
  }, []);

  // Send notification to a specific user (admin actors only — the
  // create_notification RPC enforces this server-side).
  const notifyUser = useCallback(async (
    userId: string,
    title: string,
    message: string,
    type: Notification['type'],
    relatedId?: string,
    relatedType?: string
  ) => {
    try {
      const { error } = await supabase.rpc('create_notification', {
        p_user_id: userId,
        p_title: title,
        p_message: message,
        p_type: type,
        p_related_content_type: relatedType || null,
        p_related_content_id: relatedId || null,
        p_sender_id: authUser?.id || null,
      });

      if (error) throw error;
    } catch (error) {
      console.error('Error notifying user:', error);
    }
  }, [authUser?.id]);

  // Send notification to all admins (any authenticated user — recipients
  // are fixed server-side to the admins table).
  const notifyAdmins = useCallback(async (
    title: string,
    message: string,
    type: string,
    relatedId?: string,
    relatedType?: string
  ) => {
    try {
      const { error } = await supabase.rpc('notify_admins', {
        p_title: title,
        p_message: message,
        p_type: type,
        p_related_content_type: relatedType || null,
        p_related_content_id: relatedId || null,
        p_sender_id: authUser?.id || null,
      });

      if (error) throw error;
    } catch (error) {
      console.error('Error notifying admins:', error);
    }
  }, [authUser?.id]);

  // Broadcast to all active students (admin function). Previously this
  // only reached admins as a stopgap; the dedicated RPC now exists.
  const notifyAllUsers = useCallback(async (
    title: string,
    message: string,
    type: string,
    relatedId?: string,
    relatedType?: string
  ) => {
    try {
      const { error } = await supabase.rpc('notify_all_active_students', {
        p_title: title,
        p_message: message,
        p_type: type,
        p_priority: 'normal',
        p_action_url: null,
        p_sender_name: authUser?.email || null,
      });

      if (error) throw error;
    } catch (error) {
      console.error('Error notifying all users:', error);
    }
  }, [authUser?.email]);

  // Play notification sound
  const playNotificationSound = () => {
    try {
      const audio = new Audio('/notification-sound.mp3');
      audio.volume = 0.5;
      audio.play().catch(() => {
        // Ignore autoplay errors
      });
    } catch {
      // Ignore errors
    }
  };

  // Keep refs for values used inside subscription callbacks so they never
  // cause the effect to re-run (which would tear down and recreate the channel).
  const preferencesRef = useRef(preferences);
  preferencesRef.current = preferences;
  const fetchUnreadCountRef = useRef(fetchUnreadCount);
  fetchUnreadCountRef.current = fetchUnreadCount;
  const fetchNotificationsRef = useRef(fetchNotifications);
  fetchNotificationsRef.current = fetchNotifications;

  // Initial fetch
  useEffect(() => {
    fetchNotifications();
    fetchPreferences();
  }, [fetchNotifications, fetchPreferences]);

  // Realtime subscription — managed by effect so the lifecycle stays in sync
  // with the user session.  Exported enableRealtime / disableRealtime callbacks
  // are kept for backward compatibility but delegate to this effect via a ref flag.
  const realtimeEnabledRef = useRef(false);

  useEffect(() => {
    const userId = authUser?.id;
    if (!userId) return;

    let channel: RealtimeChannel | null = null;
    let pollingInterval: ReturnType<typeof setInterval> | null = null;

    try {
      // Unique name per effect run: supabase.channel() REUSES an existing
      // channel with the same topic, and Date.now() can collide when StrictMode
      // double-mounts or two hook instances mount in the same millisecond.
      const channelId = `notifications-${userId}-${crypto.randomUUID()}`;

      channel = supabase
      .channel(channelId)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`
        },
        (payload) => {
          const newNotification = payload.new as Notification;
          setNotifications(prev => [newNotification, ...prev]);
          setUnreadCount(prev => prev + 1);

          if (preferencesRef.current?.sound_enabled) {
            playNotificationSound();
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`
        },
        (payload) => {
          const updated = payload.new as Notification;
          setNotifications(prev =>
            prev.map(n => (n.id === updated.id ? updated : n))
          );
          if (payload.old && (payload.old as Notification).is_read !== updated.is_read) {
            fetchUnreadCountRef.current();
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`
        },
        (payload) => {
          const deleted = payload.old as Notification;
          setNotifications(prev => prev.filter(n => n.id !== deleted.id));
          if (!deleted.is_read) {
            setUnreadCount(prev => Math.max(0, prev - 1));
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setRealtimeEnabled(true);
          realtimeEnabledRef.current = true;
        } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
          setRealtimeEnabled(false);
          realtimeEnabledRef.current = false;
          pollingInterval = setInterval(() => {
            fetchNotificationsRef.current();
          }, 30000);
        }
      });
    } catch (error) {
      // A realtime failure must never crash the UI — fall back to polling.
      console.error('Failed to set up notifications realtime subscription:', error);
      pollingInterval = setInterval(() => {
        fetchNotificationsRef.current();
      }, 30000);
    }

    return () => {
      if (channel) {
        supabase.removeChannel(channel);
      }
      if (pollingInterval) {
        clearInterval(pollingInterval);
      }
    };
  }, [authUser?.id]);

  // Backward-compatible helpers — consumers call enableRealtime() in their own
  // useEffect.  The real work is done by the effect above so these are no-ops.
  const enableRealtime = useCallback(() => {
    if (!realtimeEnabledRef.current && authUser) {
      // The effect above already handles subscription lifecycle;
      // this triggers a re-run by updating a dummy state if needed.
    }
  }, [authUser]);

  const disableRealtime = useCallback(() => {
    // Cleanup is handled by the effect's return; this is a no-op for compat.
  }, []);

  return {
    notifications,
    unreadCount,
    loading,
    preferences,
    realtimeEnabled,
    fetchNotifications,
    fetchUnreadCount,
    fetchPreferences,
    updatePreferences,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    createNotification,
    sendBulkNotifications,
    notifyAllStudents,
    notifyUser,
    notifyAdmins,
    notifyAllUsers,
    enableRealtime,
    disableRealtime
  };
}
