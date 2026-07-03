import { useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getCurrentUser as fetchCurrentUser } from '../lib/currentUser';

/**
 * Hook to get the current authenticated user from AuthContext.
 * Replaces direct `supabase.auth.getUser()` calls to prevent navigator lock conflicts.
 * 
 * ALWAYS USE THIS instead of:
 *   const { data: { user } } = await supabase.auth.getUser();
 * 
 * Usage:
 *   const user = useCurrentUser();
 *   if (user) { ... }
 */
export function useCurrentUser() {
  const { user, loading } = useAuth();
  return { user, loading };
}

/**
 * For non-hook contexts (like event handlers or RPC guards),
 * use this cached getter that minimizes Supabase auth calls.
 */
export async function getCurrentUser() {
  return fetchCurrentUser();
}
