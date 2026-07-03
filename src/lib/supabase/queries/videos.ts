// Video-related queries for unit content
import { supabase, checkSupabaseConnection } from '../../supabase';
import { UnitVideo, UnitVideoInsert, UnitVideoUpdate } from '@/types/database';

/**
 * Fetch all videos for a specific unit
 * @param secondaryLevel - The secondary level
 * @param unitName - The unit name
 * @returns Array of videos ordered by order_index
 */
export async function getVideosByUnit(secondaryLevel: string, unitName: string): Promise<UnitVideo[]> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('course_videos')
      .select('*')
      .eq('secondary_level', secondaryLevel)
      .eq('unit_name', unitName)
      .order('order_index', { ascending: true });

    if (error) {
      console.error('Error fetching videos:', error);
      throw error;
    }

    return data || [];
  } catch (error) {
    console.error('Error in getVideosByUnit:', error);
    throw error;
  }
}

/**
 * Fetch a single video by ID
 * @param videoId - The video ID
 * @returns Video details
 */
export async function getVideoById(videoId: string): Promise<UnitVideo | null> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('course_videos')
      .select('*')
      .eq('id', videoId)
      .single();

    if (error) {
      console.error('Error fetching video:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('Error in getVideoById:', error);
    throw error;
  }
}

/**
 * Create a new video
 * @param video - Video data to insert
 * @returns Created video
 */
export async function createVideo(video: UnitVideoInsert): Promise<UnitVideo> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('course_videos')
      .insert(video)
      .select()
      .single();

    if (error) {
      console.error('Error creating video:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('Error in createVideo:', error);
    throw error;
  }
}

/**
 * Update an existing video
 * @param videoId - The video ID
 * @param updates - Video data to update
 * @returns Updated video
 */
export async function updateVideo(videoId: string, updates: UnitVideoUpdate): Promise<UnitVideo> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('course_videos')
      .update(updates)
      .eq('id', videoId)
      .select()
      .single();

    if (error) {
      console.error('Error updating video:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('Error in updateVideo:', error);
    throw error;
  }
}

/**
 * Delete a video
 * @param videoId - The video ID
 * @returns Success status
 */
export async function deleteVideo(videoId: string): Promise<void> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { error } = await supabase
      .from('course_videos')
      .delete()
      .eq('id', videoId);

    if (error) {
      console.error('Error deleting video:', error);
      throw error;
    }
  } catch (error) {
    console.error('Error in deleteVideo:', error);
    throw error;
  }
}

/**
 * Fetch videos by secondary level and unit name
 * @param secondaryLevel - The secondary level (e.g., '1st Secondary')
 * @param unitName - The unit name
 * @returns Array of videos
 */
export async function getVideosByLevelAndUnit(
  secondaryLevel: string,
  unitName: string
): Promise<UnitVideo[]> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('course_videos')
      .select('*')
      .eq('secondary_level', secondaryLevel)
      .eq('unit_name', unitName)
      .order('order_index', { ascending: true });

    if (error) {
      console.error('Error fetching videos by level and unit:', error);
      throw error;
    }

    return data || [];
  } catch (error) {
    console.error('Error in getVideosByLevelAndUnit:', error);
    throw error;
  }
}