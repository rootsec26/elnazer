/**
 * Shared error response utility for Edge Functions.
 * Production-hardened: NEVER exposes raw error messages, stack traces,
 * or internal details to clients.
 */

/** Safe generic error messages by category */
const SAFE_MESSAGES: Record<string, string> = {
  unauthorized: 'Authentication required',
  forbidden: 'You do not have permission to perform this action',
  not_found: 'The requested resource was not found',
  bad_request: 'Invalid request parameters',
  conflict: 'A conflicting operation is in progress',
  upload_failed: 'File upload failed. Please try again',
  delete_failed: 'File deletion failed. Please try again',
  database_error: 'An error occurred while processing your request',
  internal: 'An error occurred while processing your request',
  rate_limit: 'Too many requests. Please try again later',
};

/**
 * Creates a safe error Response for Edge Functions.
 * Logs full error details server-side; returns only generic messages to clients.
 */
export function errorResponse(
  status: number,
  category: keyof typeof SAFE_MESSAGES,
  corsHeaders: Record<string, string> = {},
  details?: string // Only for internal logging, never sent to client
): Response {
  // Log full details server-side only (Deno inspect, not exposed to client)
  if (details) {
    console.error(`[ERROR] ${category}:`, details);
  }

  return new Response(
    JSON.stringify({
      error: SAFE_MESSAGES[category] || SAFE_MESSAGES.internal,
    }),
    {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
}

/**
 * Creates a safe success Response for Edge Functions.
 */
export function successResponse(
  data: Record<string, unknown>,
  corsHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
