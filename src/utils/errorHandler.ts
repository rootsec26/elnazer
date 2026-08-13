// Supabase Error Handler Utility
// Production-hardened: NEVER exposes raw error messages, DB codes, or stack traces to clients

/**
 * Sanitized error message mapping by PostgreSQL error code.
 * Returns only generic user-facing messages — no internal details.
 */
const SAFE_ERROR_MESSAGES: Record<string, string> = {
  '23505': 'This record already exists',
  '42501': 'Insufficient permissions',
  'PGRST116': 'Data not found',
  'PGRST301': 'Error in data request',
  '22P02': 'Invalid data format',
  '23503': 'This record is referenced by other data',
  '23502': 'Required field is missing',
  '42P01': 'Internal error',
  'PGRST204': 'No data found',
};

/**
 * Returns a safe, generic error message for display to users.
 * NEVER returns raw error.message, error.details, error.hint, or error.code.
 */
export const handleSupabaseError = (error: any): string => {
  // Log full error details server-side only (stripped from production by Terser)
  if (import.meta.env.DEV) {
    console.error('Supabase Error:', {
      message: error?.message,
      details: error?.details,
      hint: error?.hint,
      code: error?.code,
    });
  }

  const errorCode = error?.code || '';

  // Map known PostgreSQL/PostgREST codes to safe messages
  if (SAFE_ERROR_MESSAGES[errorCode]) {
    return SAFE_ERROR_MESSAGES[errorCode];
  }

  // Never expose raw error.message — always return a generic fallback
  return 'An error occurred while processing your request';
};

/**
 * Logs error context for debugging (stripped from production builds by Terser/esbuild).
 */
export const logError = (context: string, error: any) => {
  if (import.meta.env.DEV) {
    console.error(`[${context}]`, {
      timestamp: new Date().toISOString(),
      code: error?.code,
      // Intentionally omit message, details, hint to prevent accidental exposure
    });
  }
};

export const isNetworkError = (error: any): boolean => {
  return !error?.code && !error?.message;
};

export const isAuthError = (error: any): boolean => {
  return error?.code === 'PGRST301' ||
         error?.message?.includes('JWT') ||
         error?.message?.includes('auth');
};
