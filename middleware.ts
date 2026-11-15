import { createServerClient } from '@supabase/ssr'
import type { Database } from './src/types/database.js'

export async function middleware(request: Request): Promise<Response | undefined> {
  const url = new URL(request.url);
  const pathname = url.pathname;

  // Static PWA/TWA files must be served directly without auth or redirects.
  if (
    pathname.startsWith("/.well-known/") ||
    pathname.startsWith("/downloads/") ||
    pathname === "/offline" ||
    pathname === "/offline.html" ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/manifest.json"
  ) {
    return;
  }

  // Parse cookies from request headers
  const cookieHeader = request.headers.get('cookie') || ''
  const cookies: Record<string, string> = {}
  cookieHeader.split(';').forEach(cookie => {
    const [name, value] = cookie.trim().split('=')
    if (name && value) {
      cookies[name] = value
    }
  })

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) { return cookies[name] },
        set(name: string, value: string, options: any) {
          // Note: In a standard Request, we can't set cookies
          // This would need to be handled in the response
        },
        remove(name: string, options: any) {
          // Note: In a standard Request, we can't remove cookies
          // This would need to be handled in the response
        },
      },
    }
  )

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
