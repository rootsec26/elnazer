import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';

interface BanStatus {
  isBanned: boolean;
  banType: string | null;
  banReason: string | null;
  banExpiresAt: string | null;
  daysRemaining: number | null;
  canAccessCourse: boolean;
  requiresAdminIntervention: boolean;
}

interface SecurityState {
  banStatus: BanStatus | null;
  termsAccepted: boolean | null;
  checking: boolean;
  error: string | null;
  logoutCount: number;
  deviceSwitches: number;
  wrongCodeAttempts: number;
}

// Generate device fingerprint
const getDeviceFingerprint = (): string => {
  const components = [
    navigator.userAgent,
    navigator.language,
    screen.width + 'x' + screen.height,
    screen.colorDepth.toString(),
    new Date().getTimezoneOffset().toString(),
    !!window.sessionStorage,
    !!window.localStorage,
    !!window.indexedDB,
    navigator.platform,
    navigator.hardwareConcurrency?.toString() || 'unknown',
  ];
  const str = components.join('###');
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(16, '0');
};

// Get IP address
const getIPAddress = async (): Promise<string> => {
  try {
    const response = await fetch('https://api.ipify.org?format=json');
    const data = await response.json();
    return data.ip || 'unknown';
  } catch {
    return 'unknown';
  }
};

export const useStudentSecurity = (studentId: string | undefined) => {
  const [state, setState] = useState<SecurityState>({
    banStatus: null,
    termsAccepted: null,
    checking: true,
    error: null,
    logoutCount: 0,
    deviceSwitches: 0,
    wrongCodeAttempts: 0,
  });

  const [deviceFingerprint] = useState(() => getDeviceFingerprint());

  // Check ban status
  const checkBanStatus = useCallback(async () => {
    if (!studentId) return;

    try {
      const { data, error } = await supabase.rpc('check_student_ban_status', {
        p_student_id: studentId,
      });

      if (error) throw error;

      if (data && data.length > 0) {
        const ban = data[0];
        setState((prev) => ({
          ...prev,
          banStatus: {
            isBanned: ban.is_banned,
            banType: ban.ban_type,
            banReason: ban.ban_reason,
            banExpiresAt: ban.ban_expires_at,
            daysRemaining: ban.days_remaining,
            canAccessCourse: ban.can_access_course,
            requiresAdminIntervention: ban.requires_admin_intervention,
          },
        }));
      }
    } catch (err) {
      console.error('Error checking ban status:', err);
      setState((prev) => ({ ...prev, error: 'Failed to check ban status' }));
    }
  }, [studentId]);

  // Check if terms accepted
  const checkTermsAccepted = useCallback(async () => {
    if (!studentId) return;

    try {
      const { data, error } = await supabase
        .from('student_terms_acceptance')
        .select('id')
        .eq('student_id', studentId)
        .eq('terms_version', 'v1.0')
        .maybeSingle();

      if (error) throw error;

      setState((prev) => ({
        ...prev,
        termsAccepted: !!data,
      }));
    } catch (err) {
      console.error('Error checking terms:', err);
      setState((prev) => ({ ...prev, error: 'Failed to check terms acceptance' }));
    }
  }, [studentId]);

  // Get violations summary
  const getViolationsSummary = useCallback(async () => {
    if (!studentId) return;

    try {
      const { data, error } = await supabase.rpc('get_student_violations_summary', {
        p_student_id: studentId,
      });

      if (error) throw error;

      if (data && data.length > 0) {
        const summary = data[0];
        setState((prev) => ({
          ...prev,
          logoutCount: summary.account_switches_24h,
          deviceSwitches: summary.device_switches_24h,
          wrongCodeAttempts: summary.wrong_code_attempts_1h,
        }));
      }
    } catch (err) {
      console.error('Error getting violations summary:', err);
    }
  }, [studentId]);

  // Track device and check for switches
  const trackDevice = useCallback(async () => {
    if (!studentId) return null;

    try {
      const ipAddress = await getIPAddress();
      
      const { data, error } = await supabase.rpc('track_device_and_check_switch', {
        p_student_id: studentId,
        p_device_fingerprint: deviceFingerprint,
        p_ip_address: ipAddress,
      });

      if (error) throw error;

      if (data && data.length > 0) {
        const result = data[0];
        
        // Update state with latest switch count
        setState((prev) => ({
          ...prev,
          deviceSwitches: result.switch_count,
        }));

        // If banned, update ban status
        if (result.is_banned) {
          await checkBanStatus();
        }

        return {
          isAllowed: result.is_allowed,
          shouldLogout: result.should_logout,
          isBanned: result.is_banned,
          message: result.ban_message,
          switchCount: result.switch_count,
        };
      }
    } catch (err) {
      console.error('Error tracking device:', err);
    }
    return null;
  }, [studentId, deviceFingerprint, checkBanStatus]);

  // Track logout
  const trackLogout = useCallback(async () => {
    if (!studentId) return null;

    try {
      const ipAddress = await getIPAddress();
      
      const { data, error } = await supabase.rpc('track_logout_and_check_ban', {
        p_student_id: studentId,
        p_ip_address: ipAddress,
        p_device_fingerprint: deviceFingerprint,
      });

      if (error) throw error;

      if (data && data.length > 0) {
        const result = data[0];
        
        setState((prev) => ({
          ...prev,
          logoutCount: result.logout_count,
        }));

        // If banned, update ban status
        if (result.is_now_banned) {
          await checkBanStatus();
        }

        return {
          logoutCount: result.logout_count,
          isBanned: result.is_now_banned,
          message: result.ban_message,
        };
      }
    } catch (err) {
      console.error('Error tracking logout:', err);
    }
    return null;
  }, [studentId, deviceFingerprint, checkBanStatus]);

  // Validate lecture code with attempt tracking
  const validateLectureCode = useCallback(async (
    lectureId: string,
    enteredCode: string,
    correctCode: string
  ): Promise<{
    isValid: boolean;
    isBanned: boolean;
    message: string | null;
    attemptsRemaining: number;
    requiresAdmin: boolean;
  } | null> => {
    if (!studentId) return null;

    try {
      const ipAddress = await getIPAddress();
      
      const { data, error } = await supabase.rpc('validate_lecture_code_with_attempts', {
        p_student_id: studentId,
        p_lecture_id: lectureId,
        p_entered_code: enteredCode,
        p_correct_code: correctCode,
        p_ip_address: ipAddress,
        p_device_fingerprint: deviceFingerprint,
      });

      if (error) throw error;

      if (data && data.length > 0) {
        const result = data[0];
        
        // Update wrong attempts count
        if (!result.is_valid && !result.is_banned) {
          setState((prev) => ({
            ...prev,
            wrongCodeAttempts: 3 - result.attempts_remaining,
          }));
        }

        // If banned, update ban status
        if (result.is_banned) {
          await checkBanStatus();
        }

        return {
          isValid: result.is_valid,
          isBanned: result.is_banned,
          message: result.ban_message,
          attemptsRemaining: result.attempts_remaining,
          requiresAdmin: result.requires_admin,
        };
      }
    } catch (err) {
      console.error('Error validating lecture code:', err);
    }
    return null;
  }, [studentId, deviceFingerprint, checkBanStatus]);

  // Initial checks
  useEffect(() => {
    if (!studentId) {
      setState((prev) => ({ ...prev, checking: false }));
      return;
    }

    const runChecks = async () => {
      setState((prev) => ({ ...prev, checking: true }));
      
      await Promise.all([
        checkBanStatus(),
        checkTermsAccepted(),
        getViolationsSummary(),
      ]);

      // Track device on initial load
      await trackDevice();

      setState((prev) => ({ ...prev, checking: false }));
    };

    runChecks();
  }, [studentId, checkBanStatus, checkTermsAccepted, getViolationsSummary, trackDevice]);

  return {
    ...state,
    deviceFingerprint,
    refreshBanStatus: checkBanStatus,
    refreshTermsStatus: checkTermsAccepted,
    trackLogout,
    trackDevice,
    validateLectureCode,
  };
};
