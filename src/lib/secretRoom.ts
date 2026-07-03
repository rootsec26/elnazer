import { supabase } from './supabase';

export interface SecretRoomCode {
  id: string;
  code: string;
  academic_year: string;
  is_used: boolean;
  used_by_student_id: string | null;
  created_at: string;
  used_at: string | null;
}

export interface SecretRoomSetting {
  academic_year: string;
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
 * Generates dynamic access codes for a specific academic year.
 * Requires Admin privileges.
 */
export async function generateSecretRoomCodes(
  academicYear: string,
  count: number,
  adminId: string
): Promise<{ success: boolean; codes?: string[]; error?: string }> {
  try {
    const codesToInsert = [];
    for (let i = 0; i < count; i++) {
      // Generate a random code: e.g., SR-10-A1B2C3D4
      const randomPart = Math.random().toString(36).substring(2, 10).toUpperCase();
      const code = `SR-${academicYear.replace('Grade', '')}-${randomPart}`;
      codesToInsert.push({
        code,
        academic_year: academicYear,
        created_by: adminId,
        is_used: false,
      });
    }

    const { data, error } = await supabase
      .from('secret_room_codes')
      .insert(codesToInsert)
      .select('code');

    if (error) {
      throw error;
    }

    return { success: true, codes: data.map((row: { code: string }) => row.code) };
  } catch (err: any) {
    console.error('Error generating codes:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Retrieves the generated access codes for a specific academic year.
 * Requires Admin privileges.
 */
export async function getSecretRoomCodes(academicYear: string): Promise<SecretRoomCode[]> {
  try {
    const { data, error } = await supabase
      .from('secret_room_codes')
      .select('*')
      .eq('academic_year', academicYear)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data as SecretRoomCode[];
  } catch (err) {
    console.error('Error fetching secret room codes:', err);
    return [];
  }
}

/**
 * Updates the global password for a specific academic year.
 * Requires Admin privileges.
 */
export async function updateSecretRoomPassword(
  academicYear: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase
      .from('secret_room_settings')
      .upsert(
        { academic_year: academicYear, access_password: newPassword, updated_at: new Date().toISOString() },
        { onConflict: 'academic_year' }
      );

    if (error) throw error;
    return { success: true };
  } catch (err: any) {
    console.error('Error updating secret room password:', err);
    return { success: false, error: err.message };
  }
}
