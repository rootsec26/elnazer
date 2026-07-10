import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

/**
 * Global ban guard hook.
 * Runs once at the App root level to:
 * 1. Check profiles.is_banned on mount (gracefully handles missing column)
 * 2. Subscribe to Realtime changes on the user's profile row
 * 3. Immediately redirect to /banned if is_banned becomes true
 */
export function useBanGuard() {
  const { user, loading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const redirectedRef = useRef(false);

  const checkBanned = async (): Promise<boolean> => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('is_banned')
        .eq('id', user!.id)
        .single();

      if (error) {
        if (error.code === 'PGRST116' || error.code === '406') {
          return false;
        }
        console.warn('[useBanGuard] Could not check ban status:', error.message);
        return false;
      }

      return data?.is_banned === true;
    } catch {
      return false;
    }
  };

  // Check is_banned on mount and when user changes
  useEffect(() => {
    if (authLoading || !user) return;

    const checkBanStatus = async () => {
      const banned = await checkBanned();
      if (banned && !redirectedRef.current) {
        redirectedRef.current = true;
        navigate('/banned', { replace: true });
      }
    };

    checkBanStatus();
  }, [user, authLoading, navigate]);

  // Subscribe to Realtime changes on the user's profile row with fallback to polling
  useEffect(() => {
    if (authLoading || !user) return;

    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }

    let pollingInterval: NodeJS.Timeout | null = null;

    const channel = supabase
      .channel(`profile-ban-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${user.id}`,
        },
        (payload) => {
          const newProfile = payload.new as { is_banned?: boolean };
          if (newProfile?.is_banned && !redirectedRef.current) {
            redirectedRef.current = true;
            signOut().catch(() => {}).finally(() => {
              navigate('/banned', { replace: true });
            });
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('Ban guard realtime connected successfully');
        } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
          console.warn('Ban guard realtime connection failed, falling back to polling');
          pollingInterval = setInterval(async () => {
            const banned = await checkBanned();
            if (banned && !redirectedRef.current) {
              redirectedRef.current = true;
              signOut().catch(() => {}).finally(() => {
                navigate('/banned', { replace: true });
              });
            }
          }, 10000);
        }
      });

    channelRef.current = channel;

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
      if (pollingInterval) {
        clearInterval(pollingInterval);
      }
    };
  }, [user, authLoading, navigate, signOut]);
}
