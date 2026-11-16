import { useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { queryCache, cacheKeys, cacheTTL } from '../lib/queryCache';

interface ProfileData {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  email?: string | null;
}

/**
 * Hook for fetching and caching user profiles.
 * Prevents duplicate fetches for the same user ID across components.
 * 
 * Usage:
 *   const { getProfile } = useCachedProfile();
 *   const profile = await getProfile(userId);
 */
export function useCachedProfile() {
  const [loading, setLoading] = useState(false);

  const getProfile = useCallback(async (userId: string): Promise<ProfileData | null> => {
    if (!userId) return null;

    // Check cache first
    const cacheKey = cacheKeys.profile(userId);
    const cached = queryCache.get<ProfileData>(cacheKey);
    if (cached) {
      return cached;
    }

    // Fetch from database
    try {
      const { data, error } = await supabase
        .from('public_profiles_safe')
        .select('id, display_name, avatar_url, username')
        .eq('id', userId)
        .maybeSingle();

      if (error || !data) {
        return null;
      }

      const profileData: ProfileData = {
        id: data.id,
        display_name: data.display_name,
        avatar_url: data.avatar_url,
        email: null,
      };

      // Cache the result
      queryCache.set(cacheKey, profileData, cacheTTL.profile);

      return profileData;
    } catch (err) {
      console.error('Error fetching profile:', err);
      return null;
    }
  }, []);

  const getProfiles = useCallback(async (userIds: string[]): Promise<Map<string, ProfileData>> => {
    const result = new Map<string, ProfileData>();
    const uncachedIds: string[] = [];

    // Check cache for each ID
    for (const id of userIds) {
      const cacheKey = cacheKeys.profile(id);
      const cached = queryCache.get<ProfileData>(cacheKey);
      if (cached) {
        result.set(id, cached);
      } else {
        uncachedIds.push(id);
      }
    }

    // Fetch uncached profiles in batch
    if (uncachedIds.length > 0) {
      try {
        const { data, error } = await supabase
          .from('public_profiles_safe')
          .select('id, display_name, avatar_url, username')
          .in('id', uncachedIds);

        if (!error && data) {
          for (const profile of data) {
            const profileData: ProfileData = {
              id: profile.id,
              display_name: profile.display_name,
              avatar_url: profile.avatar_url,
              email: null,
            };
            result.set(profile.id, profileData);
            // Cache each profile
            queryCache.set(cacheKeys.profile(profile.id), profileData, cacheTTL.profile);
          }
        }
      } catch (err) {
        console.error('Error fetching profiles batch:', err);
      }
    }

    return result;
  }, []);

  const invalidateProfile = useCallback((userId: string) => {
    queryCache.invalidate(cacheKeys.profile(userId));
  }, []);

  return {
    getProfile,
    getProfiles,
    invalidateProfile,
    loading,
  };
}

export default useCachedProfile;
