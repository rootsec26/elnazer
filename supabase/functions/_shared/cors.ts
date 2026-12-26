const staticOrigins = [
  'https://elnazer.vercel.app',
  'https://vertex26.vercel.app',
  'http://localhost:3000',
  'http://localhost:5173',  // Vite dev server
];

// Extra origins from secrets: FRONTEND_URL (single) and ALLOWED_ORIGINS
// (comma-separated). Set FRONTEND_URL to the production domain so the
// deployed site is not blocked by CORS.
const envOrigins = [
  Deno.env.get('FRONTEND_URL'),
  ...(Deno.env.get('ALLOWED_ORIGINS') || '').split(','),
]
  .map((o) => (o || '').trim())
  .filter(Boolean);

const allowedOrigins = [...new Set([...staticOrigins, ...envOrigins])];

export const corsHeaders = {
  'Access-Control-Allow-Origin': (origin: string | undefined) => {
    // Strict origin validation - only allow whitelisted origins
    if (origin && allowedOrigins.includes(origin)) {
      return origin;
    }
    // Return first allowed origin as fallback (not *)
    return allowedOrigins[0];
  },
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-request-id, x-correlation-id',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Credentials': 'true',
  'Access-Control-Max-Age': '86400',  // 24 hours preflight cache
  'Access-Control-Expose-Headers': 'x-request-id, x-correlation-id',
};

export function getCorsHeaders(origin: string | undefined): Record<string, string> {
  const allowedOrigin = origin && allowedOrigins.includes(origin) ? origin : allowedOrigins[0];
  
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-request-id, x-correlation-id',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Max-Age': '86400',
    'Access-Control-Expose-Headers': 'x-request-id, x-correlation-id',
    'Vary': 'Origin',
  };
}

export function handleCors(req: Request): Response | null {
  if (req.method === 'OPTIONS') {
    const origin = req.headers.get('origin');
    return new Response(null, {
      status: 200,
      headers: getCorsHeaders(origin),
    });
  }
  return null;
}