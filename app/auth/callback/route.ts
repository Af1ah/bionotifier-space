import { NextResponse, type NextRequest } from "next/server";
import { afterSignIn } from "@/lib/data/after-sign-in";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * Handles Supabase Auth PKCE callback (Magic Link / OAuth)
 * and routes the user to /owner or /app based on public.profiles.role.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next");

  const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
  if (isDemo || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return NextResponse.redirect(`${origin}/app`);
  }

  if (code) {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .maybeSingle();

      const role = profile?.role === "owner" ? "owner" : "client";

      return NextResponse.redirect(new URL(afterSignIn(nextParam, role), origin));
    }
  }

  return NextResponse.redirect(`${origin}/signin?error=auth_callback_failed`);
}
