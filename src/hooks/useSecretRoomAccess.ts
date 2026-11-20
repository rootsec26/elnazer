import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { getGradeId, SESSION_KEY } from '../components/SecretRoomEntry';

export type SecretRoomAccessState = 'checking' | 'granted' | 'denied';

/**
 * Server-side guard for the /secret-room pages.
 *
 * - Admins always pass.
 * - Students pass when the `check_secret_room_access` RPC (migration 108)
 *   confirms the server recorded a claimed code for auth.uid() — that row is
 *   only written by validate_secret_room_access after code+password succeed.
 * - Until that RPC is deployed (or on transient RPC errors) we fall back to
 *   the existing session mechanism: the SESSION_KEY sessionStorage flag that
 *   PremiumHero sets right after a successful server validation. This is the
 *   same session mechanism the platform already used — never localStorage.
 */
export function useSecretRoomAccess(): SecretRoomAccessState {
  const { user, loading, isAdminLoading, adminRole } = useAuth();
  const [state, setState] = useState<SecretRoomAccessState>('checking');

  useEffect(() => {
    if (loading || isAdminLoading) {
      setState('checking');
      return;
    }
    if (!user) {
      setState('denied');
      return;
    }
    if (adminRole === 'super_admin' || adminRole === 'admin') {
      setState('granted');
      return;
    }

    const gradeId = getGradeId(user.user_metadata?.academic_level);
    const sessionOk = !!gradeId && sessionStorage.getItem(SESSION_KEY) === gradeId;
    let cancelled = false;

    (async () => {
      try {
        const { data, error } = await supabase.rpc('check_secret_room_access');
        if (cancelled) return;
        if (!error) {
          // RPC is authoritative once deployed.
          setState(data === true ? 'granted' : 'denied');
          return;
        }
        // RPC missing (PGRST202 / 42883) or transient failure → existing session mechanism.
        setState(sessionOk ? 'granted' : 'denied');
      } catch {
        if (!cancelled) setState(sessionOk ? 'granted' : 'denied');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, loading, isAdminLoading, adminRole]);

  return state;
}

export default useSecretRoomAccess;
