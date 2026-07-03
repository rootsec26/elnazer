let cachedUserPromise: Promise<any> | null = null;
let cachedUserTimestamp = 0;
const CACHE_TTL_MS = 5000;

export async function getCurrentUser() {
  const now = Date.now();

  if (cachedUserPromise && now - cachedUserTimestamp < CACHE_TTL_MS) {
    return cachedUserPromise.catch(() => null);
  }

  cachedUserPromise = (async () => {
    try {
      const { supabase } = await import('./supabase');
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error) {
        throw error;
      }
      const user = session?.user ?? null;
      cachedUserTimestamp = Date.now();
      return user;
    } catch (error) {
      cachedUserTimestamp = Date.now();
      const isAbortError = error instanceof Error && error.name === 'AbortError';
      if (!isAbortError) {
        console.warn('Error fetching current user:', error);
      }
      return null;
    }
  })();

  return cachedUserPromise;
}

export function clearCurrentUserCache() {
  cachedUserPromise = null;
  cachedUserTimestamp = 0;
}
