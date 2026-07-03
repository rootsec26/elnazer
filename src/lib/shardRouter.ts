/**
 * Database Shard Router
 * Routes queries to appropriate database shard based on user email
 * Supports 500K concurrent users across multiple regions
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Shard configuration
interface ShardConfig {
  id: number;
  name: string;
  region: string;
  url: string;
  anonKey: string;
  rangeStart: string;
  rangeEnd: string;
}

// Shard pool to reuse connections
class ShardPool {
  private pools: Map<number, SupabaseClient> = new Map();
  private config: Map<number, ShardConfig> = new Map();

  constructor(shards: ShardConfig[]) {
    shards.forEach(shard => {
      this.config.set(shard.id, shard);
    });
  }

  getClient(shardId: number): SupabaseClient {
    if (!this.pools.has(shardId)) {
      const config = this.config.get(shardId);
      if (!config) {
        throw new Error(`Shard ${shardId} not found`);
      }

      const client = createClient(config.url, config.anonKey, {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
        },
        db: {
          schema: 'public',
        },
      });

      this.pools.set(shardId, client);
    }

    return this.pools.get(shardId)!;
  }

  getConfig(shardId: number): ShardConfig | undefined {
    return this.config.get(shardId);
  }

  getAllShards(): ShardConfig[] {
    return Array.from(this.config.values());
  }
}

// Shard configurations (loaded from environment)
const SHARDS: ShardConfig[] = [
  // Egypt Region
  {
    id: 1,
    name: 'shard_egypt_a_f',
    region: 'cairo',
    url: import.meta.env.VITE_SUPABASE_SHARD_EG1_URL || '',
    anonKey: import.meta.env.VITE_SUPABASE_SHARD_EG1_ANON_KEY || '',
    rangeStart: 'a',
    rangeEnd: 'f',
  },
  {
    id: 2,
    name: 'shard_egypt_g_m',
    region: 'cairo',
    url: import.meta.env.VITE_SUPABASE_SHARD_EG2_URL || '',
    anonKey: import.meta.env.VITE_SUPABASE_SHARD_EG2_ANON_KEY || '',
    rangeStart: 'g',
    rangeEnd: 'm',
  },
  {
    id: 3,
    name: 'shard_egypt_n_z',
    region: 'cairo',
    url: import.meta.env.VITE_SUPABASE_SHARD_EG3_URL || '',
    anonKey: import.meta.env.VITE_SUPABASE_SHARD_EG3_ANON_KEY || '',
    rangeStart: 'n',
    rangeEnd: 'z',
  },
  // Saudi Region
  {
    id: 4,
    name: 'shard_saudi_a_f',
    region: 'riyadh',
    url: import.meta.env.VITE_SUPABASE_SHARD_SA1_URL || '',
    anonKey: import.meta.env.VITE_SUPABASE_SHARD_SA1_ANON_KEY || '',
    rangeStart: 'a',
    rangeEnd: 'f',
  },
  {
    id: 5,
    name: 'shard_saudi_g_m',
    region: 'riyadh',
    url: import.meta.env.VITE_SUPABASE_SHARD_SA2_URL || '',
    anonKey: import.meta.env.VITE_SUPABASE_SHARD_SA2_ANON_KEY || '',
    rangeStart: 'g',
    rangeEnd: 'm',
  },
  {
    id: 6,
    name: 'shard_saudi_n_z',
    region: 'riyadh',
    url: import.meta.env.VITE_SUPABASE_SHARD_SA3_URL || '',
    anonKey: import.meta.env.VITE_SUPABASE_SHARD_SA3_ANON_KEY || '',
    rangeStart: 'n',
    rangeEnd: 'z',
  },
  // UAE Region
  {
    id: 7,
    name: 'shard_uae_a_f',
    region: 'dubai',
    url: import.meta.env.VITE_SUPABASE_SHARD_AE1_URL || '',
    anonKey: import.meta.env.VITE_SUPABASE_SHARD_AE1_ANON_KEY || '',
    rangeStart: 'a',
    rangeEnd: 'f',
  },
  {
    id: 8,
    name: 'shard_uae_g_m',
    region: 'dubai',
    url: import.meta.env.VITE_SUPABASE_SHARD_AE2_URL || '',
    anonKey: import.meta.env.VITE_SUPABASE_SHARD_AE2_ANON_KEY || '',
    rangeStart: 'g',
    rangeEnd: 'm',
  },
  {
    id: 9,
    name: 'shard_uae_n_z',
    region: 'dubai',
    url: import.meta.env.VITE_SUPABASE_SHARD_AE3_URL || '',
    anonKey: import.meta.env.VITE_SUPABASE_SHARD_AE3_ANON_KEY || '',
    rangeStart: 'n',
    rangeEnd: 'z',
  },
  // Numbers/Other
  {
    id: 10,
    name: 'shard_numbers',
    region: 'auto',
    url: import.meta.env.VITE_SUPABASE_SHARD_NUM_URL || '',
    anonKey: import.meta.env.VITE_SUPABASE_SHARD_NUM_ANON_KEY || '',
    rangeStart: '0',
    rangeEnd: '9',
  },
];

// Initialize shard pool
const shardPool = new ShardPool(SHARDS);

/**
 * Get shard ID from user email
 */
export function getShardIdFromEmail(email: string, region: 'egypt' | 'saudi' | 'uae' | 'auto' = 'auto'): number {
  const firstChar = email.charAt(0).toLowerCase();
  
  // Map to shard based on region preference + email first char
  if (region === 'egypt') {
    if (firstChar >= 'a' && firstChar <= 'f') return 1;
    if (firstChar >= 'g' && firstChar <= 'm') return 2;
    if (firstChar >= 'n' && firstChar <= 'z') return 3;
  }
  
  if (region === 'saudi') {
    if (firstChar >= 'a' && firstChar <= 'f') return 4;
    if (firstChar >= 'g' && firstChar <= 'm') return 5;
    if (firstChar >= 'n' && firstChar <= 'z') return 6;
  }
  
  if (region === 'uae') {
    if (firstChar >= 'a' && firstChar <= 'f') return 7;
    if (firstChar >= 'g' && firstChar <= 'm') return 8;
    if (firstChar >= 'n' && firstChar <= 'z') return 9;
  }
  
  // Auto-routing based on email first char (distributed across regions)
  if (firstChar >= 'a' && firstChar <= 'c') return 1;
  if (firstChar >= 'd' && firstChar <= 'f') return 4;
  if (firstChar >= 'g' && firstChar <= 'i') return 2;
  if (firstChar >= 'j' && firstChar <= 'l') return 5;
  if (firstChar >= 'm' && firstChar <= 'o') return 3;
  if (firstChar >= 'p' && firstChar <= 'r') return 6;
  if (firstChar >= 's' && firstChar <= 'u') return 7;
  if (firstChar >= 'v' && firstChar <= 'z') return 8;
  if (firstChar >= '0' && firstChar <= '9') return 10;
  
  return 1; // Default
}

/**
 * Get Supabase client for user shard
 */
export function getUserShard(userEmail: string, region?: 'egypt' | 'saudi' | 'uae' | 'auto'): SupabaseClient {
  const shardId = getShardIdFromEmail(userEmail, region);
  return shardPool.getClient(shardId);
}

/**
 * Get Supabase client by shard ID
 */
export function getShardById(shardId: number): SupabaseClient {
  return shardPool.getClient(shardId);
}

/**
 * Shard router for queries
 */
export class ShardRouter {
  private userEmail: string;
  private shardId: number;
  private client: SupabaseClient;

  constructor(userEmail: string, preferredRegion?: 'egypt' | 'saudi' | 'uae' | 'auto') {
    this.userEmail = userEmail;
    this.shardId = getShardIdFromEmail(userEmail, preferredRegion);
    this.client = shardPool.getClient(this.shardId);
  }

  /**
   * Execute query on user's shard
   */
  async query<T = any>(
    table: string,
    options?: {
      select?: string;
      filter?: Record<string, any>;
      order?: { column: string; ascending?: boolean };
      limit?: number;
      single?: boolean;
    }
  ): Promise<{ data: T | null; error: Error | null }> {
    let query = this.client.from(table).select(options?.select || '*');

    if (options?.filter) {
      Object.entries(options.filter).forEach(([key, value]) => {
        query = query.eq(key, value);
      });
    }

    if (options?.order) {
      query = query.order(options.order.column, { ascending: options.order.ascending ?? true });
    }

    if (options?.limit) {
      query = query.limit(options.limit);
    }

    if (options?.single) {
      query = query.single();
    }

    const { data, error } = await query;
    return { data: data as T, error };
  }

  /**
   * Insert data on user's shard
   */
  async insert<T = any>(table: string, data: Partial<T>): Promise<{ data: T | null; error: Error | null }> {
    const result = await this.client.from(table).insert(data).select().single();
    return { data: result.data as T, error: result.error };
  }

  /**
   * Update data on user's shard
   */
  async update<T = any>(
    table: string,
    filter: Record<string, any>,
    data: Partial<T>
  ): Promise<{ data: T | null; error: Error | null }> {
    let query = this.client.from(table).update(data);
    
    Object.entries(filter).forEach(([key, value]) => {
      query = query.eq(key, value);
    });

    const result = await query.select().single();
    return { data: result.data as T, error: result.error };
  }

  /**
   * Delete data on user's shard
   */
  async delete(table: string, filter: Record<string, any>): Promise<{ error: Error | null }> {
    let query = this.client.from(table).delete();
    
    Object.entries(filter).forEach(([key, value]) => {
      query = query.eq(key, value);
    });

    const { error } = await query;
    return { error };
  }

  /**
   * Execute RPC on user's shard
   */
  async rpc<T = any>(fn: string, params?: Record<string, any>): Promise<{ data: T | null; error: Error | null }> {
    const { data, error } = await this.client.rpc(fn, params);
    return { data: data as T, error };
  }

  /**
   * Get shard info
   */
  getShardInfo(): { id: number; config: ShardConfig | undefined } {
    return { id: this.shardId, config: shardPool.getConfig(this.shardId) };
  }
}

/**
 * Cross-shard query aggregator
 */
export async function queryAllShards<T = any>(
  table: string,
  options?: {
    select?: string;
    filter?: Record<string, any>;
    limit?: number;
  }
): Promise<{ data: T[]; errors: Error[] }> {
  const shards = shardPool.getAllShards();
  const results: T[] = [];
  const errors: Error[] = [];

  await Promise.all(
    shards.map(async (shard) => {
      try {
        const client = shardPool.getClient(shard.id);
        let query = client.from(table).select(options?.select || '*');

        if (options?.filter) {
          Object.entries(options.filter).forEach(([key, value]) => {
            query = query.eq(key, value);
          });
        }

        if (options?.limit) {
          query = query.limit(options.limit);
        }

        const { data, error } = await query;
        
        if (error) {
          errors.push(error);
        } else if (data) {
          results.push(...(data as T[]));
        }
      } catch (err) {
        errors.push(err as Error);
      }
    })
  );

  return { data: results, errors };
}

/**
 * Monitor shard health
 */
export async function checkShardHealth(): Promise<
  { shardId: number; healthy: boolean; latency: number; error?: string }[]
> {
  const shards = shardPool.getAllShards();
  
  return Promise.all(
    shards.map(async (shard) => {
      const start = Date.now();
      try {
        const client = shardPool.getClient(shard.id);
        const { error } = await client.from('shard_health').select('id').limit(1);
        
        return {
          shardId: shard.id,
          healthy: !error,
          latency: Date.now() - start,
          error: error?.message,
        };
      } catch (err) {
        return {
          shardId: shard.id,
          healthy: false,
          latency: Date.now() - start,
          error: (err as Error).message,
        };
      }
    })
  );
}

/**
 * React hook for shard-aware queries
 */
export function useShardRouter(userEmail: string, preferredRegion?: 'egypt' | 'saudi' | 'uae' | 'auto') {
  const routerRef = useRef(new ShardRouter(userEmail, preferredRegion));

  return {
    router: routerRef.current,
    shardInfo: routerRef.current.getShardInfo(),
    query: routerRef.current.query.bind(routerRef.current),
    insert: routerRef.current.insert.bind(routerRef.current),
    update: routerRef.current.update.bind(routerRef.current),
    delete: routerRef.current.delete.bind(routerRef.current),
    rpc: routerRef.current.rpc.bind(routerRef.current),
  };
}

// Import for the hook
import { useRef } from 'react';
