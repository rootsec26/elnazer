import { supabase } from './supabase';

/**
 * Global map to track ongoing RPC promises per RPC name.
 * This helps prevent overlapping calls that can cause lock contention.
 */
const rpcPromises: Record<string, Promise<any>> = {};

/**
 * Wrap a supabase RPC call with guard to avoid concurrent executions of the same RPC.
 * If a call for the same rpcName is already in progress, returns the existing promise.
 * Otherwise, invokes the provided rpcFn and stores the promise until it resolves/rejects.
 *
 * @param rpcName - The identifier of the RPC (e.g., 'student_has_secret_room')
 * @param rpcFn - A function that returns the supabase.rpc promise.
 * @returns The result of the RPC call.
 */
export async function rpcGuard<T>(rpcName: string, rpcFn: () => Promise<T>): Promise<T> {
  if (rpcPromises[rpcName]) {
    // Return the existing in‑flight promise to deduplicate calls.
    return rpcPromises[rpcName] as Promise<T>;
  }
  const rawPromise = rpcFn();
  // Ensure we have a proper Promise and clean up after it settles.
  const promise = (typeof (rawPromise as any).finally === 'function'
    ? (rawPromise as Promise<any>).finally(() => {
        delete rpcPromises[rpcName];
      })
    : Promise.resolve(rawPromise).then(
        (res) => {
          delete rpcPromises[rpcName];
          return res;
        },
        (err) => {
          delete rpcPromises[rpcName];
          throw err;
        }
      ));
  rpcPromises[rpcName] = promise as Promise<any>;
  return promise;
}
