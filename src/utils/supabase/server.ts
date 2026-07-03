import { createServerClient } from "@supabase/ssr";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Note: This is adapted for Vite. 
// For SSR in Vite, you would need to pass cookies from your server request context.
export const createClient = (cookieStore: { getAll: () => { name: string; value: string }[]; set: (name: string, value: string, options?: any) => void }) => {
  return createServerClient(
    supabaseUrl!,
    supabaseKey!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => 
              cookieStore.set(name, value, options)
            );
          } catch {
            // Server component context - can be ignored if middleware handles session refresh
          }
        },
      },
    },
  );
};
