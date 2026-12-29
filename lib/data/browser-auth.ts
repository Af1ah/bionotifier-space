"use client";

import { createClient } from "@/lib/supabase/client";
import { afterSignIn } from "./after-sign-in";
import { demoMode } from "./mode";

export const previewDestinations = demoMode ? [
  { href: "/owner", label: "Enter as Owner" },
  { href: "/app", label: "Enter as Client" },
] : null;

export const workspaceLabel = demoMode ? "eSSL / ADMS · Demo" : "eSSL / ADMS · Live";
export const workspaceName = demoMode ? "IronCore Gym" : process.env.NEXT_PUBLIC_VENUE_NAME || "BioNotifier Space";

export async function signIn(input: { mode: "password" | "magic"; email: string; password: string; next: string | null }) {
  if (demoMode) throw new Error("Choose a demo dashboard.");
  const supabase = createClient();

  if (input.mode === "magic") {
    const callback = new URL("/auth/callback", window.location.origin);
    if (input.next) callback.searchParams.set("next", input.next);
    const { error } = await supabase.auth.signInWithOtp({
      email: input.email,
      options: { emailRedirectTo: callback.href },
    });
    if (error) throw error;
    return { kind: "sent" } as const;
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: input.email,
    password: input.password,
  });
  if (error || !data.user) throw error ?? new Error("Invalid credentials.");
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
  return { kind: "signed-in", href: afterSignIn(input.next, profile?.role === "owner" ? "owner" : "client") } as const;
}

export async function signOut() {
  if (demoMode) return;
  const { error } = await createClient().auth.signOut();
  if (error) throw error;
}
