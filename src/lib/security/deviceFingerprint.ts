/**
 * Device Fingerprinting Library
 * Generates a unique device fingerprint based on browser properties
 */

// Simple hash function for strings
async function hashString(str: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(str);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// Get browser fingerprint components
function getFingerprintComponents(): Record<string, string> {
  const components: Record<string, string> = {};

  // Screen properties
  components.screenResolution = `${screen.width}x${screen.height}`;
  components.screenColorDepth = String(screen.colorDepth);
  components.screenPixelDepth = String(screen.pixelDepth);

  // Browser properties
  components.userAgent = navigator.userAgent;
  components.language = navigator.language;
  components.languages = navigator.languages?.join(',') || '';
  components.platform = navigator.platform;
  components.hardwareConcurrency = String(navigator.hardwareConcurrency || 0);
  components.maxTouchPoints = String(navigator.maxTouchPoints || 0);

  // Timezone
  components.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  components.timezoneOffset = String(new Date().getTimezoneOffset());

  // Canvas fingerprint (simple version)
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (ctx) {
      canvas.width = 200;
      canvas.height = 50;
      ctx.textBaseline = 'top';
      ctx.font = '14px Arial';
      ctx.fillStyle = '#f60';
      ctx.fillRect(125, 1, 62, 20);
      ctx.fillStyle = '#069';
      ctx.fillText('DeviceFingerprint', 2, 15);
      components.canvasHash = canvas.toDataURL().slice(-50);
    }
  } catch {
    components.canvasHash = 'canvas-not-available';
  }

  // WebGL fingerprint
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (gl) {
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      if (debugInfo) {
        components.webglVendor = gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL);
        components.webglRenderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
      }
    }
  } catch {
    components.webglHash = 'webgl-not-available';
  }

  // Audio fingerprint
  try {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    components.audioSampleRate = String(audioContext.sampleRate);
    audioContext.close();
  } catch {
    components.audioHash = 'audio-not-available';
  }

  // Performance memory (if available)
  if ('memory' in performance) {
    const memory = (performance as any).memory;
    components.jsHeapSizeLimit = String(memory.jsHeapSizeLimit || 0);
  }

  return components;
}

// Generate device fingerprint
export async function generateDeviceFingerprint(): Promise<string> {
  const components = getFingerprintComponents();
  
  // Sort keys for consistent hashing
  const sortedKeys = Object.keys(components).sort();
  const fingerprintString = sortedKeys
    .map(key => `${key}:${components[key]}`)
    .join('|');

  return await hashString(fingerprintString);
}

// Get device info for storage
export function getDeviceInfo(): Record<string, any> {
  return {
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    language: navigator.language,
    screenResolution: `${screen.width}x${screen.height}`,
    hardwareConcurrency: navigator.hardwareConcurrency,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    timestamp: new Date().toISOString(),
  };
}

// Store fingerprint in Supabase user metadata
export async function storeFingerprintInMetadata(
  supabase: any,
  fingerprint: string,
  deviceInfo: Record<string, any>
): Promise<boolean> {
  try {
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    
    if (userError || !user) {
      console.error('Failed to get user:', userError);
      return false;
    }

    // Get existing fingerprints
    const existingFingerprints = user.user_metadata?.device_fingerprints || [];
    
    // Check if this fingerprint already exists
    const existingIndex = existingFingerprints.findIndex(
      (f: any) => f.hash === fingerprint
    );

    if (existingIndex >= 0) {
      // Update last seen
      existingFingerprints[existingIndex].lastSeen = new Date().toISOString();
    } else {
      // Add new fingerprint
      existingFingerprints.push({
        hash: fingerprint,
        deviceInfo,
        addedAt: new Date().toISOString(),
        lastSeen: new Date().toISOString(),
        isTrusted: false,
      });
    }

    // Keep only last 10 fingerprints
    const trimmedFingerprints = existingFingerprints.slice(-10);

    // Update user metadata
    const { error } = await supabase.auth.updateUser({
      data: {
        device_fingerprints: trimmedFingerprints,
        current_fingerprint: fingerprint,
      }
    });

    if (error) {
      console.error('Failed to update fingerprint:', error);
      return false;
    }

    return true;
  } catch (error) {
    console.error('Error storing fingerprint:', error);
    return false;
  }
}

// Verify fingerprint against stored metadata
export async function verifyFingerprintInMetadata(
  supabase: any,
  currentFingerprint: string
): Promise<{ verified: boolean; isTrusted: boolean; reason?: string }> {
  try {
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    
    if (userError || !user) {
      return { verified: false, isTrusted: false, reason: 'User not authenticated' };
    }

    const storedFingerprints = user.user_metadata?.device_fingerprints || [];
    
    // Find matching fingerprint
    const matchingFingerprint = storedFingerprints.find(
      (f: any) => f.hash === currentFingerprint
    );

    if (!matchingFingerprint) {
      return { 
        verified: false, 
        isTrusted: false, 
        reason: 'New device detected' 
      };
    }

    return {
      verified: true,
      isTrusted: matchingFingerprint.isTrusted || false,
    };
  } catch (error) {
    console.error('Error verifying fingerprint:', error);
    return { verified: false, isTrusted: false, reason: 'Verification error' };
  }
}

// Mark fingerprint as trusted (after 2FA verification)
export async function trustFingerprint(
  supabase: any,
  fingerprint: string
): Promise<boolean> {
  try {
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    
    if (userError || !user) {
      return false;
    }

    const existingFingerprints = user.user_metadata?.device_fingerprints || [];
    
    const updatedFingerprints = existingFingerprints.map((f: any) => {
      if (f.hash === fingerprint) {
        return { ...f, isTrusted: true, trustedAt: new Date().toISOString() };
      }
      return f;
    });

    const { error } = await supabase.auth.updateUser({
      data: {
        device_fingerprints: updatedFingerprints,
      }
    });

    return !error;
  } catch (error) {
    console.error('Error trusting fingerprint:', error);
    return false;
  }
}

// Hook for React components
export function useDeviceFingerprint() {
  const getFingerprint = async () => {
    const fingerprint = await generateDeviceFingerprint();
    const deviceInfo = getDeviceInfo();
    return { fingerprint, deviceInfo };
  };

  return { getFingerprint };
}
