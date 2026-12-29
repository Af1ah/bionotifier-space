import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function requireOwner() {
  const client = await createServerSupabaseClient();
  const { data } = await client.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) return Response.json({ error: "Sign in to continue." }, { status: 401 });

  const { data: profile } = await client.from("profiles").select("role").eq("id", id).maybeSingle();
  if (profile?.role !== "owner") {
    return Response.json({ error: "Owner access required." }, { status: 403 });
  }
}
