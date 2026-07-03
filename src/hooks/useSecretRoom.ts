import { rpcGuard } from '../lib/rpcGuard';
import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';

interface SecretRoomStatus {
  has_access: boolean;
  code_id: string | null;
  code: string | null;
  remaining_uses: number;
  room_title: string;
  room_description: string;
  is_new_code: boolean;
}

interface SecretRoomCode {
  id: string;
  code: string;
  room_title: string;
  room_description: string;
  max_uses: number;
  current_uses: number;
  remaining_uses: number;
  is_active: boolean;
  is_used: boolean;
  expires_at: string | null;
  generated_at: string;
  notes: string | null;
}

export function useSecretRoom() {
  const [status, setStatus] = useState<SecretRoomStatus | null>(null);
  const [userCodes, setUserCodes] = useState<SecretRoomCode[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Check if user has secret room access
  const checkAccess = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const { data, error: rpcError } = await rpcGuard('student_has_secret_room', () => supabase.rpc('student_has_secret_room', {}));
      
      if (rpcError) throw rpcError;
      
      if (data && data.length > 0) {
        setStatus(data[0]);
      } else {
        setStatus({
          has_access: false,
          code_id: null,
          code: null,
          remaining_uses: 0,
          room_title: 'Secret Room',
          room_description: 'Exclusive content for distinguished students',
          is_new_code: false
        });
      }
    } catch (err) {
      console.error('Error checking secret room access:', err);
      setError('Failed to verify access');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Get all user's secret room codes
  const getUserCodes = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const { getCurrentUser } = await import('./useCurrentUser');
      const user = await getCurrentUser();
      if (!user) {
        setUserCodes([]);
        return;
      }

      const { data, error: dbError } = await supabase
        .from('secret_room_codes')
        .select('*')
        .eq('student_email', user.email)
        .eq('is_active', true)
        .order('generated_at', { ascending: false });

      if (dbError) throw dbError;

      const codesWithRemaining = (data || []).map(code => ({
        ...code,
        remaining_uses: code.max_uses - code.current_uses
      }));

      setUserCodes(codesWithRemaining);
    } catch (err) {
      console.error('Error fetching user codes:', err);
      setError('Failed to load codes');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Verify a secret room code
  const verifyCode = useCallback(async (code: string): Promise<{ success: boolean; message: string }> => {
    try {
      const { data, error: rpcError } = await rpcGuard('verify_secret_room_code', () => supabase.rpc('verify_secret_room_code', { p_code: code.trim().toUpperCase() }));

      if (rpcError) throw rpcError;

      if (data && data.length > 0) {
        const result = data[0];
        if (result.is_valid) {
          await checkAccess(); // Refresh access status
          return { success: true, message: result.reason };
        } else {
          return { success: false, message: result.reason };
        }
      }

      return { success: false, message: 'Invalid code' };
    } catch (err) {
      console.error('Error verifying code:', err);
      return { success: false, message: 'An error occurred during verification' };
    }
  }, [checkAccess]);

  // Get secret room content
  const getRoomContent = useCallback(async () => {
    try {
      const { data, error: dbError } = await supabase
        .from('secret_room_content')
        .select('*')
        .eq('is_active', true)
        .order('display_order', { ascending: true });

      if (dbError) throw dbError;

      return data || [];
    } catch (err) {
      console.error('Error fetching room content:', err);
      return [];
    }
  }, []);

  // Initial check
  useEffect(() => {
    checkAccess();
  }, [checkAccess]);

  return {
    status,
    userCodes,
    isLoading,
    error,
    checkAccess,
    getUserCodes,
    verifyCode,
    getRoomContent,
    hasAccess: status?.has_access || false
  };
}
