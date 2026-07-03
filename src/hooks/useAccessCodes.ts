import { useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

export interface AccessCode {
  id: string;
  code: string;
  contentType: string;
  contentId: string;
  contentTitle?: string;
  studentEmail: string;
  studentName?: string;
  maxUses: number;
  currentUses: number;
  isActive: boolean;
  expiresAt?: string;
  generatedAt: string;
  notes?: string;
}

export interface ContentAccessSettings {
  id: string;
  contentType: string;
  contentId: string;
  requiresCode: boolean;
  defaultMaxUses: number;
  defaultExpiryDays: number;
  contentTitle?: string;
}

export interface GeneratedCodeInfo {
  codeId: string;
  code: string;
  studentEmail: string;
  studentName?: string;
}

export function useAccessCodes() {
  const { user, isAdmin } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Check if content requires access code
  const checkContentAccess = useCallback(async (
    contentType: string,
    contentId: string
  ) => {
    try {
      const { data, error } = await supabase
        .from('content_access_settings')
        .select('*')
        .eq('content_type', contentType)
        .eq('content_id', contentId)
        .maybeSingle();

      if (error) throw error;

      return {
        requiresCode: data?.requires_code || false,
        settings: data as ContentAccessSettings | null,
      };
    } catch (err: any) {
      console.error('Error checking content access:', err);
      return { requiresCode: false, settings: null };
    }
  }, []);

  // Verify access code
  const verifyCode = useCallback(async (
    code: string,
    contentType: string,
    contentId: string
  ) => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .rpc('verify_access_code', {
          p_code: code,
          p_content_type: contentType,
          p_content_id: contentId,
        });

      if (error) throw error;

      return {
        isValid: data?.[0]?.is_valid || false,
        canAccess: data?.[0]?.can_access || false,
        reason: data?.[0]?.reason || '',
        remainingUses: data?.[0]?.remaining_uses || 0,
        studentName: data?.[0]?.student_name,
      };
    } catch (err: any) {
      setError(err.message);
      return {
        isValid: false,
        canAccess: false,
        reason: err.message,
        remainingUses: 0,
      };
    } finally {
      setLoading(false);
    }
  }, []);

  // Generate batch of codes
  const generateCodes = useCallback(async (
    contentType: string,
    contentId: string,
    contentTitle: string,
    courseId: string,
    unitId: string,
    studentEmails: string[],
    maxUses: number = 1,
    expiryDays: number = 30,
    notes?: string
  ): Promise<GeneratedCodeInfo[]> => {
    if (!isAdmin || !user) {
      setError('Unauthorized');
      return [];
    }

    try {
      setLoading(true);
      setError(null);

      // First, enable code requirement for this content
      await supabase.from('content_access_settings').upsert({
        content_type: contentType,
        content_id: contentId,
        requires_code: true,
        default_max_uses: maxUses,
        default_expiry_days: expiryDays,
        content_title: contentTitle,
      }, { onConflict: 'content_type,content_id' });

      // Generate codes
      const { data, error } = await supabase
        .rpc('generate_access_codes_batch', {
          p_content_type: contentType,
          p_content_id: contentId,
          p_course_id: courseId,
          p_unit_id: unitId,
          p_student_emails: studentEmails,
          p_max_uses: maxUses,
          p_expiry_days: expiryDays,
          p_notes: notes,
        });

      if (error) throw error;

      return (data || []).map((row: any) => ({
        codeId: row.code_id,
        code: row.code,
        studentEmail: row.student_email,
        studentName: row.student_name,
      }));
    } catch (err: any) {
      setError(err.message);
      return [];
    } finally {
      setLoading(false);
    }
  }, [isAdmin, user]);

  // Get codes for content (teacher view)
  const getContentCodes = useCallback(async (
    contentType: string,
    contentId: string
  ): Promise<AccessCode[]> => {
    if (!isAdmin) return [];

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('access_codes')
        .select('*')
        .eq('content_type', contentType)
        .eq('content_id', contentId)
        .order('generated_at', { ascending: false });

      if (error) throw error;

      return (data || []).map(mapAccessCode);
    } catch (err: any) {
      setError(err.message);
      return [];
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  // Deactivate a code
  const deactivateCode = useCallback(async (codeId: string) => {
    if (!isAdmin) return false;

    try {
      setLoading(true);
      const { error } = await supabase
        .from('access_codes')
        .update({ is_active: false })
        .eq('id', codeId);

      if (error) throw error;
      return true;
    } catch (err: any) {
      setError(err.message);
      return false;
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  // Delete content access requirement
  const removeAccessRequirement = useCallback(async (
    contentType: string,
    contentId: string
  ) => {
    if (!isAdmin) return false;

    try {
      setLoading(true);
      
      // Deactivate all codes
      await supabase
        .from('access_codes')
        .update({ is_active: false })
        .eq('content_type', contentType)
        .eq('content_id', contentId);

      // Remove requirement
      await supabase
        .from('content_access_settings')
        .update({ requires_code: false })
        .eq('content_type', contentType)
        .eq('content_id', contentId);

      return true;
    } catch (err: any) {
      setError(err.message);
      return false;
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  // Map database row to AccessCode interface
  const mapAccessCode = (row: any): AccessCode => ({
    id: row.id,
    code: row.code,
    contentType: row.content_type,
    contentId: row.content_id,
    contentTitle: row.content_title,
    studentEmail: row.student_email,
    studentName: row.student_name,
    maxUses: row.max_uses,
    currentUses: row.current_uses,
    isActive: row.is_active,
    expiresAt: row.expires_at,
    generatedAt: row.generated_at,
    notes: row.notes,
  });

  return {
    loading,
    error,
    checkContentAccess,
    verifyCode,
    generateCodes,
    getContentCodes,
    deactivateCode,
    removeAccessRequirement,
  };
}

export default useAccessCodes;
