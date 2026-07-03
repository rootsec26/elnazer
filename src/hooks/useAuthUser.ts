import { useState, useEffect } from 'react';
import { getCurrentUser } from '../lib/currentUser';

/**
 * Centralized hook to fetch the authenticated Supabase user once.
 * Other hooks import this hook and use the returned `user` object,
 * eliminating repeated `supabase.auth.getUser()` calls that caused
 * navigator lock conflicts.
 */
export function useAuthUser() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUser = async () => {
      const fetchedUser = await getCurrentUser();
      setUser(fetchedUser || null);
      setLoading(false);
    };
    fetchUser();
  }, []);

  return { user, loading };
}
