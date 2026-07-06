import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { RealtimeChannel, AuthChangeEvent, Session } from '@supabase/supabase-js';
import { getCurrentUser } from '../lib/currentUser';

interface OnlineUser {
  id: string;
  email: string;
  last_seen: string;
  is_online: boolean;
}

export function useOnlineUsers() {
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);
  const [onlineCount, setOnlineCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const channelRef = useRef<RealtimeChannel | null>(null);

  // Track user presence
  const trackPresence = useCallback(async () => {
    if (!channelRef.current) {
      const user = await getCurrentUser();
      const userId = user?.id || 'anonymous';

      const channel = supabase.channel('online-users', {
        config: {
          presence: {
            key: userId
          }
        }
      });

      // Listen for presence events
      channel
        .on('presence', { event: 'sync' }, () => {
          const presenceState = channel.presenceState();
          const onlineUserIds = Object.keys(presenceState);

          setOnlineCount(onlineUserIds.length);

          const onlineUsersList = onlineUserIds.map(id => ({
            id,
            email: 'user@example.com',
            last_seen: new Date().toISOString(),
            is_online: true
          }));

          setOnlineUsers(onlineUsersList);
        })
        .on('presence', { event: 'join' }, ({ key, newPresences }: { key: string; newPresences: unknown[] }) => {
          console.log('User joined:', key, newPresences);
          setOnlineCount(prev => prev + 1);
        })
        .on('presence', { event: 'leave' }, ({ key, leftPresences }: { key: string; leftPresences: unknown[] }) => {
          console.log('User left:', key, leftPresences);
          setOnlineCount(prev => Math.max(0, prev - 1));
        });

      // Subscribe first, then track presence
      await channel.subscribe((status) => {
        if (status === 'CHANNEL_ERROR') {
          console.warn('Online users realtime subscription failed - realtime may not be enabled on the database');
        }
      });

      // Track current user only after subscription
      if (user) {
        await channel.track({
          user_id: user.id,
          online_at: new Date().toISOString(),
        });
      }

      channelRef.current = channel;
    }
  }, []);

  // Initialize presence tracking
  useEffect(() => {
    setLoading(true);
    trackPresence()
      .catch((err) => {
        console.warn('Failed to track online presence - realtime may not be available:', err);
      })
      .finally(() => setLoading(false));

    // Cleanup subscription on unmount — use ref to avoid stale closure
    return () => {
      if (channelRef.current) {
        channelRef.current.unsubscribe();
        channelRef.current = null;
      }
    };
  }, [trackPresence]);

  // Handle auth state changes
  useEffect(() => {
    const { data: { subscription: authSubscription } } = supabase.auth.onAuthStateChange(
      async (event: AuthChangeEvent, session: Session | null) => {
        if (event === 'SIGNED_IN' && session?.user) {
          const ch = channelRef.current;
          if (ch && ch.state === 'joined') {
            await ch.track({
              user_id: session.user.id,
              online_at: new Date().toISOString(),
            });
          } else {
            await trackPresence();
          }
        } else if (event === 'SIGNED_OUT') {
          const ch = channelRef.current;
          if (ch) {
            ch.unsubscribe();
            channelRef.current = null;
            setOnlineCount(0);
            setOnlineUsers([]);
          }
        }
      }
    );

    return () => {
      authSubscription.unsubscribe();
    };
  }, [trackPresence]);

  return {
    onlineUsers,
    onlineCount,
    loading,
    isOnline: onlineCount > 0
  };
}
