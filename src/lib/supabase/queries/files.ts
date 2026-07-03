// File-related queries for unit content
import { supabase, checkSupabaseConnection } from '../../supabase';
import { UnitFile, UnitFileInsert, UnitFileUpdate } from '@/types/database';

/**
 * Fetch all files for a specific unit
 * @param secondaryLevel - The secondary level
 * @param unitName - The unit name
 * @returns Array of files ordered by order_index
 */
export async function getFilesByUnit(secondaryLevel: string, unitName: string): Promise<UnitFile[]> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('course_files')
      .select('*')
      .eq('secondary_level', secondaryLevel)
      .eq('unit_name', unitName)
      .order('order_index', { ascending: true });

    if (error) {
      console.error('Error fetching files:', error);
      throw error;
    }

    return data || [];
  } catch (error) {
    console.error('Error in getFilesByUnit:', error);
    throw error;
  }
}

/**
 * Fetch a single file by ID
 * @param fileId - The file ID
 * @returns File details
 */
export async function getFileById(fileId: string): Promise<UnitFile | null> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('course_files')
      .select('*')
      .eq('id', fileId)
      .single();

    if (error) {
      console.error('Error fetching file:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('Error in getFileById:', error);
    throw error;
  }
}

/**
 * Create a new file
 * @param file - File data to insert
 * @returns Created file
 */
export async function createFile(file: UnitFileInsert): Promise<UnitFile> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('course_files')
      .insert(file)
      .select()
      .single();

    if (error) {
      console.error('Error creating file:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('Error in createFile:', error);
    throw error;
  }
}

/**
 * Update an existing file
 * @param fileId - The file ID
 * @param updates - File data to update
 * @returns Updated file
 */
export async function updateFile(fileId: string, updates: UnitFileUpdate): Promise<UnitFile> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('course_files')
      .update(updates)
      .eq('id', fileId)
      .select()
      .single();

    if (error) {
      console.error('Error updating file:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('Error in updateFile:', error);
    throw error;
  }
}

/**
 * Delete a file
 * @param fileId - The file ID
 * @returns Success status
 */
export async function deleteFile(fileId: string): Promise<void> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { error } = await supabase
      .from('course_files')
      .delete()
      .eq('id', fileId);

    if (error) {
      console.error('Error deleting file:', error);
      throw error;
    }
  } catch (error) {
    console.error('Error in deleteFile:', error);
    throw error;
  }
}

/**
 * Fetch files by secondary level and unit name
 * @param secondaryLevel - The secondary level (e.g., '1st Secondary')
 * @param unitName - The unit name
 * @returns Array of files
 */
export async function getFilesByLevelAndUnit(
  secondaryLevel: string,
  unitName: string
): Promise<UnitFile[]> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('course_files')
      .select('*')
      .eq('secondary_level', secondaryLevel)
      .eq('unit_name', unitName)
      .order('order_index', { ascending: true });

    if (error) {
      console.error('Error fetching files by level and unit:', error);
      throw error;
    }

    return data || [];
  } catch (error) {
    console.error('Error in getFilesByLevelAndUnit:', error);
    throw error;
  }
}