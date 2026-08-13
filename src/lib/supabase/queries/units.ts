// Unit-related queries and data fetching functions
import { supabase, checkSupabaseConnection } from '../../supabase';
import { Unit, UnitWithContent } from '../../types/database';

/**
 * Fetch all units for a specific grade/secondary level
 * @param secondaryLevel - e.g., '1st Secondary', '2nd Secondary', '3rd Secondary'
 * @returns Array of units with content counts
 */
export async function getUnitsByGrade(secondaryLevel: string): Promise<UnitWithContent[]> {
  try {
    // Check connection first
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('units')
      .select('*')
      .eq('secondary_level', secondaryLevel)
      .order('unit_number', { ascending: true });

    if (error) {
      console.error('Error fetching units:', error);
      throw error;
    }

    // Fetch content counts for each unit
    const unitsWithContent = await Promise.all(
      (data || []).map(async (unit) => {
        const counts = await getUnitContentCounts(unit.id);
        return {
          ...unit,
          ...counts,
        } as UnitWithContent;
      })
    );

    return unitsWithContent;
  } catch (error) {
    console.error('Error in getUnitsByGrade:', error);
    throw error;
  }
}

/**
 * Fetch all secondary levels/grades (alias for getAllGrades)
 * @returns Array of unique secondary levels
 */
export async function getGrades(): Promise<string[]> {
  return getAllGrades();
}

/**
 * Fetch all secondary levels/grades
 * @returns Array of unique secondary levels
 */
export async function getAllGrades(): Promise<string[]> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('units')
      .select('secondary_level')
      .order('secondary_level', { ascending: true });

    if (error) {
      console.error('Error fetching grades:', error);
      throw error;
    }

    // Get unique values
    const uniqueGrades = Array.from(new Set(data?.map(item => item.secondary_level) || [])) as string[];
    return uniqueGrades;
  } catch (error) {
    console.error('Error in getAllGrades:', error);
    throw error;
  }
}

/**
 * Get content counts for a specific unit
 * @param unitId - The unit ID
 * @returns Object with counts for each content type
 */
async function getUnitContentCounts(unitId: string): Promise<{
  videos_count: number;
  files_count: number;
  vocabulary_count: number;
  quizzes_count: number;
  announcements_count: number;
}> {
  try {
    // Primary counts come from the dedicated unit content tables keyed on unit_id.
    // We use allSettled so a missing table / RLS 403 (e.g. legacy deployments that
    // only populate `content_items`) never blocks the other counts.
    const [videosCount, filesCount, vocabularyCount, quizzesCount, announcementsCount] = await Promise.all([
      supabase.from('unit_videos').select('id', { count: 'exact', head: true }).eq('unit_id', unitId),
      supabase.from('unit_files').select('id', { count: 'exact', head: true }).eq('unit_id', unitId),
      supabase.from('unit_vocabulary').select('id', { count: 'exact', head: true }).eq('unit_id', unitId),
      supabase.from('quizzes').select('id', { count: 'exact', head: true }).eq('unit_id', unitId),
      supabase.from('unit_announcements').select('id', { count: 'exact', head: true }).eq('unit_id', unitId),
    ]);

    // Fallback/complement: the legacy content_items table (type video/file/quiz)
    // is still used by the routed UnitPage and the AddVideo/AddFile/AddQuiz forms.
    let contentItems: { unit_id: string | null; type: string }[] = [];
    try {
      const { data, error } = await supabase
        .from('content_items')
        .select('unit_id, type')
        .eq('unit_id', unitId);
      if (!error && data) contentItems = data;
    } catch (err) {
      console.warn('Error fetching content_items counts:', err);
    }

    const countType = (type: string) => contentItems.filter((i) => i.type === type).length;

    return {
      // Merge the two sources without double counting identical content:
      // use the larger count when both storage models are populated.
      videos_count: Math.max(videosCount.count || 0, countType('video')),
      files_count: Math.max(filesCount.count || 0, countType('file')),
      quizzes_count: Math.max(quizzesCount.count || 0, countType('quiz')),
      vocabulary_count: vocabularyCount.count || 0,
      announcements_count: announcementsCount.count || 0,
    };
  } catch (error) {
    console.error('Error getting content counts:', error);
    return {
      videos_count: 0,
      files_count: 0,
      vocabulary_count: 0,
      quizzes_count: 0,
      announcements_count: 0,
    };
  }
}

/**
 * Fetch a single unit by ID
 * @param unitId - The unit ID
 * @returns Unit details with content counts
 */
export async function getUnitById(unitId: string): Promise<UnitWithContent | null> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('units')
      .select('*')
      .eq('id', unitId)
      .single();

    if (error) {
      console.error('Error fetching unit:', error);
      throw error;
    }

    if (!data) return null;

    const counts = await getUnitContentCounts(unitId);
    return {
      ...data,
      ...counts,
    } as UnitWithContent;
  } catch (error) {
    console.error('Error in getUnitById:', error);
    throw error;
  }
}