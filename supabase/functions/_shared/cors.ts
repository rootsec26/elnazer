const allowedOrigins = [
  'https://masarx.vercel.app',
  'http://localhost:3000',
];

export const corsHeaders = {
  'Access-Control-Allow-Origin': (origin: string | undefined) => {
    return allowedOrigins.includes(origin || '') ? origin : allowedOrigins[0];
  },
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Credentials': 'true',
};