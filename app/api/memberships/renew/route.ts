import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { demoMode } from "@/lib/data/mode";

export async function POST() {
  if (demoMode) return Response.json({ error: "Use the demo dashboard." }, { status: 404 });
  try {
    const client = await createServerSupabaseClient();
    const session = await client.auth.getClaims();
    const userId = session.data?.claims?.sub;
    if (!userId) return Response.json({ error: "Sign in to renew." }, { status: 401 });
    const admin = createAdminSupabaseClient();
    const { error } = await admin.rpc("request_space_renewal", { p_user: userId });
    if (error?.code === "P0002") return Response.json({ error: "Book a slot before renewing." }, { status: 409 });
    if (error?.code === "P0001") return Response.json({ error: "This slot is full." }, { status: 409 });
    if (error) throw error;
    return Response.json({ message: "Renewal requested. Check Payments for the amount due." });
  } catch {
    return Response.json({ error: "Renewal is temporarily unavailable." }, { status: 503 });
  }
}
