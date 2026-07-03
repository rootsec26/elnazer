// Quiz-related queries for unit content
import { supabase, checkSupabaseConnection } from '../../supabase';
import { Quiz, QuizInsert, QuizUpdate } from '@/types/database';

/**
 * Fetch all quizzes for a specific unit
 * @param secondaryLevel - The secondary level
 * @param unitName - The unit name
 * @returns Array of quizzes ordered by created_at
 */
export async function getQuizzesByUnit(secondaryLevel: string, unitName: string): Promise<Quiz[]> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('quizzes')
      .select('*')
      .eq('secondary_level', secondaryLevel)
      .eq('unit_name', unitName)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching quizzes:', error);
      throw error;
    }

    return data || [];
  } catch (error) {
    console.error('Error in getQuizzesByUnit:', error);
    throw error;
  }
}

/**
 * Fetch a single quiz by ID
 * @param quizId - The quiz ID
 * @returns Quiz details
 */
export async function getQuizById(quizId: string): Promise<Quiz | null> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('quizzes')
      .select('*')
      .eq('id', quizId)
      .single();

    if (error) {
      console.error('Error fetching quiz:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('Error in getQuizById:', error);
    throw error;
  }
}

/**
 * Create a new quiz
 * @param quiz - Quiz data to insert
 * @returns Created quiz
 */
export async function createQuiz(quiz: QuizInsert): Promise<Quiz> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('quizzes')
      .insert(quiz)
      .select()
      .single();

    if (error) {
      console.error('Error creating quiz:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('Error in createQuiz:', error);
    throw error;
  }
}

/**
 * Update an existing quiz
 * @param quizId - The quiz ID
 * @param updates - Quiz data to update
 * @returns Updated quiz
 */
export async function updateQuiz(quizId: string, updates: QuizUpdate): Promise<Quiz> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('quizzes')
      .update(updates)
      .eq('id', quizId)
      .select()
      .single();

    if (error) {
      console.error('Error updating quiz:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('Error in updateQuiz:', error);
    throw error;
  }
}

/**
 * Delete a quiz
 * @param quizId - The quiz ID
 * @returns Success status
 */
export async function deleteQuiz(quizId: string): Promise<void> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { error } = await supabase
      .from('quizzes')
      .delete()
      .eq('id', quizId);

    if (error) {
      console.error('Error deleting quiz:', error);
      throw error;
    }
  } catch (error) {
    console.error('Error in deleteQuiz:', error);
    throw error;
  }
}

/**
 * Fetch quizzes by secondary level and unit name
 * @param secondaryLevel - The secondary level (e.g., '1st Secondary')
 * @param unitName - The unit name
 * @returns Array of quizzes
 */
export async function getQuizzesByLevelAndUnit(
  secondaryLevel: string,
  unitName: string
): Promise<Quiz[]> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('quizzes')
      .select('*')
      .eq('secondary_level', secondaryLevel)
      .eq('unit_name', unitName)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching quizzes by level and unit:', error);
      throw error;
    }

    return data || [];
  } catch (error) {
    console.error('Error in getQuizzesByLevelAndUnit:', error);
    throw error;
  }
}

/**
 * Fetch active quizzes for a specific unit
 * @param secondaryLevel - The secondary level
 * @param unitName - The unit name
 * @returns Array of active quizzes
 */
export async function getActiveQuizzesByUnit(secondaryLevel: string, unitName: string): Promise<Quiz[]> {
  try {
    const connectionCheck = await checkSupabaseConnection();
    if (!connectionCheck.ok) {
      throw new Error(`Database connection failed: ${connectionCheck.error}`);
    }

    const { data, error } = await supabase
      .from('quizzes')
      .select('*')
      .eq('secondary_level', secondaryLevel)
      .eq('unit_name', unitName)
      .eq('status', 'published')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching active quizzes:', error);
      throw error;
    }

    return data || [];
  } catch (error) {
    console.error('Error in getActiveQuizzesByUnit:', error);
    throw error;
  }
}