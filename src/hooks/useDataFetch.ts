import { useEffect, useState, useRef, useCallback } from "react";

type CacheEntry<T> = {
  data: T;
  timestamp: number;
};

const cache = new Map<string, CacheEntry<unknown>>();
const CACHE_TTL = 60_000; // 1 minute
const pendingRequests = new Map<string, Promise<unknown>>();

export function useDataFetch<T>(
  key: string,
  fetcher: () => Promise<T>,
  options?: { ttl?: number; enabled?: boolean }
) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  const execute = useCallback(async () => {
    const cached = cache.get(key);
    if (cached && Date.now() - cached.timestamp < (options?.ttl ?? CACHE_TTL)) {
      setData(cached.data as T);
      setLoading(false);
      return cached.data as T;
    }

    if (pendingRequests.has(key)) {
      const result = await pendingRequests.get(key);
      if (mountedRef.current) {
        setData(result as T);
        setLoading(false);
      }
      return result as T;
    }

    abortRef.current = new AbortController();
    const promise = fetcher();
    pendingRequests.set(key, promise);

    try {
      const result = await promise;
      cache.set(key, { data: result, timestamp: Date.now() });
      if (mountedRef.current) {
        setData(result as T);
        setError(null);
      }
      return result;
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err : new Error(String(err)));
      }
      throw err;
    } finally {
      pendingRequests.delete(key);
      if (mountedRef.current) setLoading(false);
    }
  }, [key, fetcher, options?.ttl]);

  useEffect(() => {
    mountedRef.current = true;
    if (options?.enabled !== false) execute();
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, [execute, options?.enabled]);

  return { data, loading, error, refetch: execute };
}

export function clearDataCache(key?: string) {
  if (key) cache.delete(key);
  else cache.clear();
}
