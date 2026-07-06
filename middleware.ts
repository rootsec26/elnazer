import { createClient } from '@supabase/supabase-js'
const supabaseUrl: string =
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "";
const supabaseAnonKey: string =
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "";

const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
})

export async function middleware(request: Request): Promise<Response | undefined> {
  const url = new URL(request.url);
  const pathname = url.pathname;

  // Auth callback, login, signup, homepage, and API routes must never be blocked.
  if (
    pathname.startsWith("/auth/") ||
    pathname.startsWith("/api/") ||
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/"
  ) {
    return;
  }

  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;

  // Protected routes - redirect unauthenticated users to /login
  const protectedPaths: string[] = [
    "/profile",
    "/admin",
    "/instructor",
    "/student-dashboard",
    "/quizzes",
    "/add",
    "/edit",
    "/gamification",
    "/notebook",
    "/weak-points",
  ];
  const isProtected: boolean = protectedPaths.some((p: string) => pathname.startsWith(p));

  if (isProtected && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirected", "true");
    return Response.redirect(loginUrl.toString(), 302);
  }

  // Allow through for all other routes
  return;
}

export const config = {
  matcher: [
    "/((?!favicon\\.ico|assets/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)$).*)",
  ],
};
