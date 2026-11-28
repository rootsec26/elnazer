import { supabase } from './supabase';

/**
 * Global map to track ongoing RPC promises per RPC name.
 * This helps prevent overlapping calls that can cause lock contention.
 */
const rpcPromises: Record<string, Promise<unknown>> = {};

/**
 * Wrap a supabase RPC call with guard to avoid concurrent executions of the same RPC.
 * If a call for the same rpcName is already in progress, returns the existing promise.
 * Otherwise, invokes the provided rpcFn and stores the promise until it resolves/rejects.
 *
 * Accepts a PostgREST builder (thenable) as well as a real Promise.
 *
 * @param rpcName - The identifier of the RPC (e.g., 'student_has_secret_room')
 * @param rpcFn - A function that returns the supabase.rpc builder/promise.
 * @returns The result of the RPC call.
 */
export async function rpcGuard<T>(rpcName: string, rpcFn: () => PromiseLike<T>): Promise<T> {
  if (rpcPromises[rpcName]) {
    // Return the existing in‑flight promise to deduplicate calls.
    return rpcPromises[rpcName] as Promise<T>;
  }
  const promise = Promise.resolve()
    .then(rpcFn)
    .finally(() => {
      delete rpcPromises[rpcName];
    });
  rpcPromises[rpcName] = promise;
  return promise;
}
