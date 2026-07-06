import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

/**
 * Global ban guard hook.
 * Runs once at the App root level to:
 * 1. Check profiles.is_banned on mount
 * 2. Subscribe to Realtime changes on the user's profile row
 * 3. Immediately redirect to /banned if is_banned becomes true
 */
export function useBanGuard() {
  const { user, loading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const redirectedRef = useRef(false);

  // Check is_banned on mount and when user changes
  useEffect(() => {
    if (authLoading || !user) return;

    const checkBanStatus = async () => {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('is_banned')
          .eq('id', user.id)
          .single();

        if (error) {
          console.warn('[useBanGuard] Could not check ban status:', error.message);
          return;
        }

        if (data?.is_banned && !redirectedRef.current) {
          redirectedRef.current = true;
          navigate('/banned', { replace: true });
        }
      } catch (err) {
        console.warn('[useBanGuard] Ban check failed:', err);
      }
    };

    checkBanStatus();
  }, [user, authLoading, navigate]);

  // Subscribe to Realtime changes on the user's profile row
  useEffect(() => {
    if (authLoading || !user) return;

    // Clean up any existing subscription
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }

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
            // Sign out and redirect to banned page
            signOut().catch(() => {}).finally(() => {
              navigate('/banned', { replace: true });
            });
          }
        }
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [user, authLoading, navigate, signOut]);
}
