// Announcement-related queries for unit content
import { supabase, checkSupabaseConnection } from '../../supabase';
import { UnitAnnouncement, UnitAnnouncementInsert, UnitAnnouncementUpdate } from '@/types/database';

/**
 * Fetch all announcements for a specific unit
 * @param secondaryLevel - The secondary level
 * @param unitName - The unit name
 * @returns Array of announcements ordered by priority and created_at
 */
export async function getAnnouncementsByUnit(secondaryLevel: string, unitName: string): Promise<UnitAnnouncement[]> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('news')
      .select('*')
      .eq('year', secondaryLevel)
      .eq('is_active', true)
      .order('priority', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(10);

    if (error) {
      console.error('Error fetching announcements:', error);
      throw error;
    }

    return data || [];
  } catch (error) {
    console.error('Error in getAnnouncementsByUnit:', error);
    throw error;
  }
}

/**
 * Fetch a single announcement by ID
 * @param announcementId - The announcement ID
 * @returns Announcement details
 */
export async function getAnnouncementById(announcementId: string): Promise<UnitAnnouncement | null> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('news')
      .select('*')
      .eq('id', announcementId)
      .single();

    if (error) {
      console.error('Error fetching announcement:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('Error in getAnnouncementById:', error);
    throw error;
  }
}

/**
 * Create a new announcement
 * @param announcement - Announcement data to insert
 * @returns Created announcement
 */
export async function createAnnouncement(announcement: UnitAnnouncementInsert): Promise<UnitAnnouncement> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('news')
      .insert(announcement)
      .select()
      .single();

    if (error) {
      console.error('Error creating announcement:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('Error in createAnnouncement:', error);
    throw error;
  }
}

/**
 * Update an existing announcement
 * @param announcementId - The announcement ID
 * @param updates - Announcement data to update
 * @returns Updated announcement
 */
export async function updateAnnouncement(
  announcementId: string,
  updates: UnitAnnouncementUpdate
): Promise<UnitAnnouncement> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('news')
      .update(updates)
      .eq('id', announcementId)
      .select()
      .single();

    if (error) {
      console.error('Error updating announcement:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('Error in updateAnnouncement:', error);
    throw error;
  }
}

/**
 * Delete an announcement
 * @param announcementId - The announcement ID
 * @returns Success status
 */
export async function deleteAnnouncement(announcementId: string): Promise<void> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { error } = await supabase
      .from('news')
      .delete()
      .eq('id', announcementId);

    if (error) {
      console.error('Error deleting announcement:', error);
      throw error;
    }
  } catch (error) {
    console.error('Error in deleteAnnouncement:', error);
    throw error;
  }
}

/**
 * Fetch announcements by secondary level and unit name
 * @param secondaryLevel - The secondary level (e.g., '1st Secondary')
 * @param unitName - The unit name
 * @returns Array of active announcements
 */
export async function getAnnouncementsByLevelAndUnit(
  secondaryLevel: string,
  unitName: string
): Promise<UnitAnnouncement[]> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('news')
      .select('*')
      .eq('year', secondaryLevel)
      .eq('is_active', true)
      .order('priority', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching announcements by level and unit:', error);
      throw error;
    }

    return data || [];
  } catch (error) {
    console.error('Error in getAnnouncementsByLevelAndUnit:', error);
    throw error;
  }
}

/**
 * Fetch urgent/important announcements for a specific unit
 * @param secondaryLevel - The secondary level
 * @param unitName - The unit name
 * @returns Array of urgent/important announcements
 */
export async function getUrgentAnnouncementsByUnit(secondaryLevel: string, unitName: string): Promise<UnitAnnouncement[]> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('news')
      .select('*')
      .eq('year', secondaryLevel)
      .eq('is_active', true)
      .in('type', ['urgent', 'academic'])
      .order('priority', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching urgent announcements:', error);
      throw error;
    }

    return data || [];
  } catch (error) {
    console.error('Error in getUrgentAnnouncementsByUnit:', error);
    throw error;
  }
}