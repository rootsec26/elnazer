import { useEffect, useState, useCallback } from "react";
import { supabase } from "../lib/supabase";

// Generate device fingerprint
const generateDeviceFingerprint = (): string => {
  const navigatorInfo = [
    navigator.userAgent,
    navigator.language,
    navigator.platform,
    screen.width,
    screen.height,
    screen.colorDepth,
    new Date().getTimezoneOffset(),
  ].join("|");

  // Simple hash
  let hash = 0;
  for (let i = 0; i < navigatorInfo.length; i++) {
    const char = navigatorInfo.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16);
};

// Get device info
const getDeviceInfo = () => {
  return {
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    language: navigator.language,
    screenResolution: `${screen.width}x${screen.height}`,
    colorDepth: screen.colorDepth,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
};

export function useDeviceProtection() {
  const [sessionId] = useState(() => crypto.randomUUID());
  const [deviceFingerprint] = useState(() => generateDeviceFingerprint());
  const [isKickedOut] = useState(false);
  const [kickoutMessage] = useState("");

  const registerSession = useCallback(async (userId: string) => {
    // Disabled temporarily
    return true;
  }, []);

  const checkSession = useCallback(async (userId: string) => {
    // Disabled temporarily
    return true;
  }, []);

  const logoutDevice = useCallback(async (userId: string) => {
    // Disabled temporarily
  }, []);

  // No useEffect interval to prevent console spam

  return {
    sessionId,
    deviceFingerprint,
    isKickedOut,
    kickoutMessage,
    registerSession,
    checkSession,
    logoutDevice,
  };
}
