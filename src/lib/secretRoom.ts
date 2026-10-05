import { supabase } from './supabase';

export interface SecretRoomCode {
  id: string;
  code: string;
  academic_year: string;
  system: string;
  grade: string;
  is_used: boolean;
  used_by_student_id: string | null;
  created_at: string;
  used_at: string | null;
}

export interface SecretRoomSetting {
  academic_year: string;
  system: string;
  grade: string;
  access_password?: string;
}

/**
 * Validates the access code and password for a specific academic year.
 * This calls the RPC function defined in the setup script.
 */
export async function validateSecretRoomAccess(
  academicYear: string,
  accessCode: string,
  password: string
): Promise<{ success: boolean; message: string }> {
  try {
    const { data, error } = await supabase.rpc('validate_secret_room_access', {
      p_academic_year: academicYear,
      p_access_code: accessCode,
      p_password: password,
    });

    if (error) {
      console.error('Error validating secret room access:', error);
      return { success: false, message: 'An error occurred while verifying the code or password.' };
    }

    return data as { success: boolean; message: string };
  } catch (err: any) {
    console.error('Exception validating secret room access:', err);
    return { success: false, message: err.message || 'An unexpected error occurred.' };
  }
}

/**
 * Generates dynamic access codes for a specific academic year and system.
 * Requires Admin privileges.
 */
export async function generateSecretRoomCodes(
  academicYear: string,
  count: number,
  adminId: string,
  system: string,
  grade: string
): Promise<{ success: boolean; codes?: string[]; error?: string }> {
  try {
    const codesToInsert = [];
    for (let i = 0; i < count; i++) {
      // Generate a random code: e.g., SR-10-A1B2C3D4
      const randomPart = Math.random().toString(36).substring(2, 10).toUpperCase();
      const code = `SR-${system.slice(0,2).toUpperCase()}-${grade}-${randomPart}`;
      codesToInsert.push({
        code,
        academic_year: academicYear,
        system,
        grade,
        created_by: adminId,
        is_used: false,
      });
    }

    const { data, error } = await supabase
      .from('secret_room_codes')
      .insert(codesToInsert)
      .select('code');

    if (error) {
      console.error('[SecretRoom] generateSecretRoomCodes insert failed:', error.code);
      return { success: false, error: 'Failed to generate codes' };
    }

    return { success: true, codes: data.map((row: { code: string }) => row.code) };
  } catch (err: any) {
    console.error('[SecretRoom] generateSecretRoomCodes unexpected error');
    return { success: false, error: 'Failed to generate codes' };
  }
}

/**
 * Retrieves the generated access codes for a specific academic year and system/grade.
 * Requires Admin privileges.
 */
export async function getSecretRoomCodes(academicYear: string, system?: string, grade?: string): Promise<SecretRoomCode[]> {
  try {
    let query = supabase
      .from('secret_room_codes')
      .select('id, code, academic_year, system, grade, is_used, used_by_student_id, created_at, used_at')
      .eq('academic_year', academicYear);

    if (system) {
      query = query.eq('system', system);
    }
    if (grade) {
      query = query.eq('grade', grade);
    }

    query = query.order('created_at', { ascending: false });

    const { data, error } = await query;

    if (error) {
      console.error('[SecretRoom] getSecretRoomCodes failed:', { academicYear, system, grade, code: error.code, message: error.message, details: error.details });
      return [];
    }
    return data as SecretRoomCode[];
  } catch (err: any) {
    console.error('[SecretRoom] getSecretRoomCodes unexpected error:', { academicYear, system, grade, message: err?.message, stack: err?.stack });
    return [];
  }
}

/**
 * Deletes a secret room code by ID.
 * Requires Admin privileges.
 */
export async function deleteSecretRoomCode(codeId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase
      .from('secret_room_codes')
      .delete()
      .eq('id', codeId);

    if (error) {
      return { success: false, error: 'Failed to delete code' };
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: 'Failed to delete code' };
  }
}

/**
 * Batch-fetches display names for a set of student IDs from public.profiles.
 */
export async function getStudentProfiles(
  studentIds: string[]
): Promise<Map<string, { display_name: string | null; email: string | null }>> {
  const result = new Map<string, { display_name: string | null; email: string | null }>();
  if (studentIds.length === 0) return result;

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, display_name, email')
      .in('id', studentIds);

    if (error || !data) return result;

    for (const profile of data) {
      result.set(profile.id, {
        display_name: profile.display_name,
        email: profile.email,
      });
    }
  } catch {
    // silent fallback — names remain unresolved
  }

  return result;
}

/**
 * Updates the global password for a specific academic year and system/grade.
 * Requires Admin privileges.
 */
export async function updateSecretRoomPassword(
  academicYear: string,
  newPassword: string,
  system: string,
  grade: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase
      .from('secret_room_settings')
      .upsert(
        { academic_year: academicYear, system, grade, access_password: newPassword, updated_at: new Date().toISOString() },
        { onConflict: 'academic_year' }
      );

    if (error) {
      console.error('[SecretRoom] updateSecretRoomPassword failed:', error.code);
      return { success: false, error: 'Failed to update password' };
    }
    return { success: true };
  } catch (err: any) {
    console.error('[SecretRoom] updateSecretRoomPassword unexpected error');
    return { success: false, error: 'Failed to update password' };
  }
}
