// Vocabulary-related queries for unit content
import { supabase, checkSupabaseConnection } from '../../supabase';
import { UnitVocabulary, UnitVocabularyInsert, UnitVocabularyUpdate } from '@/types/database';

/**
 * Fetch all vocabulary words for a specific unit
 * @param unitId - The unit ID
 * @returns Array of vocabulary words ordered by order_index
 */
export async function getVocabularyByUnit(unitId: string): Promise<UnitVocabulary[]> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('unit_vocabulary')
      .select('*')
      .eq('unit_id', unitId)
      .order('order_index', { ascending: true });

    if (error) {
      console.error('Error fetching vocabulary:', error);
      throw error;
    }

    return data || [];
  } catch (error) {
    console.error('Error in getVocabularyByUnit:', error);
    throw error;
  }
}

/**
 * Fetch a single vocabulary word by ID
 * @param vocabularyId - The vocabulary ID
 * @returns Vocabulary word details
 */
export async function getVocabularyById(vocabularyId: string): Promise<UnitVocabulary | null> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('unit_vocabulary')
      .select('*')
      .eq('id', vocabularyId)
      .single();

    if (error) {
      console.error('Error fetching vocabulary:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('Error in getVocabularyById:', error);
    throw error;
  }
}

/**
 * Create a new vocabulary word
 * @param vocabulary - Vocabulary data to insert
 * @returns Created vocabulary word
 */
export async function createVocabulary(vocabulary: UnitVocabularyInsert): Promise<UnitVocabulary> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('unit_vocabulary')
      .insert(vocabulary)
      .select()
      .single();

    if (error) {
      console.error('Error creating vocabulary:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('Error in createVocabulary:', error);
    throw error;
  }
}

/**
 * Update an existing vocabulary word
 * @param vocabularyId - The vocabulary ID
 * @param updates - Vocabulary data to update
 * @returns Updated vocabulary word
 */
export async function updateVocabulary(vocabularyId: string, updates: UnitVocabularyUpdate): Promise<UnitVocabulary> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('unit_vocabulary')
      .update(updates)
      .eq('id', vocabularyId)
      .select()
      .single();

    if (error) {
      console.error('Error updating vocabulary:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('Error in updateVocabulary:', error);
    throw error;
  }
}

/**
 * Delete a vocabulary word
 * @param vocabularyId - The vocabulary ID
 * @returns Success status
 */
export async function deleteVocabulary(vocabularyId: string): Promise<void> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { error } = await supabase
      .from('unit_vocabulary')
      .delete()
      .eq('id', vocabularyId);

    if (error) {
      console.error('Error deleting vocabulary:', error);
      throw error;
    }
  } catch (error) {
    console.error('Error in deleteVocabulary:', error);
    throw error;
  }
}

/**
 * Fetch vocabulary by unit ID
 * @param unitId - The unit ID
 * @returns Array of vocabulary words
 */
export async function getVocabularyByLevelAndUnit(
  unitId: string
): Promise<UnitVocabulary[]> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('unit_vocabulary')
      .select('*')
      .eq('unit_id', unitId)
      .order('order_index', { ascending: true });

    if (error) {
      console.error('Error fetching vocabulary by level and unit:', error);
      throw error;
    }

    return data || [];
  } catch (error) {
    console.error('Error in getVocabularyByLevelAndUnit:', error);
    throw error;
  }
}