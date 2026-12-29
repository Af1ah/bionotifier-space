import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * Next.js 16 Proxy for Supabase SSR auth session refresh & role-based routing.
 * - Calls supabase.auth.getClaims() immediately in live mode.
 * - Skips auth redirects in Demo Mode (NEXT_PUBLIC_DEMO_MODE=true).
 * - Excludes /book, /signin, /auth/callback, static assets, and /api/webhooks/*.
 */
export async function proxy(request: NextRequest) {
  const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (isDemo) return NextResponse.next({ request });
  if (!url || !key) return new NextResponse("Supabase authentication is unavailable.", { status: 503 });

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  // Always call getClaims() immediately to keep auth session cookies fresh
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  const pathname = request.nextUrl.pathname;

  const isOwnerRoute = pathname === "/owner" || pathname.startsWith("/owner/");
  const isClientRoute = pathname === "/app" || pathname.startsWith("/app/");

  // 1. Unauthenticated visitors hitting /owner or /app -> /signin?next=...
  if (!userId && (isOwnerRoute || isClientRoute)) {
    const signInUrl = request.nextUrl.clone();
    signInUrl.pathname = "/signin";
    signInUrl.searchParams.set("next", pathname);
    return redirectWithSession(signInUrl);
  }

  // 2. Authenticated role check: who goes to /owner vs /app?
  //    Source of truth is public.profiles.role (backed by Postgres RLS is_owner()).
  if (userId && isOwnerRoute) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .maybeSingle();

    if (profile?.role !== "owner") {
      const appUrl = request.nextUrl.clone();
      appUrl.pathname = "/app";
      appUrl.search = "";
      return redirectWithSession(appUrl);
    }
  }

  return response;

  function redirectWithSession(url: URL) {
    const redirect = NextResponse.redirect(url);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - /book (public booking page)
     * - /signin & /auth/callback (sign-in flow)
     * - /api/webhooks/* (external signed webhooks)
     * - /api/bookings/public (rate-limited public endpoint)
     * - _next/static, _next/image, favicon/brand/manifest assets
     */
    "/((?:app|owner)(?:/.*)?)",
  ],
};
