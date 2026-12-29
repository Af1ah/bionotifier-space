import { z } from "zod";
import { requireOwner } from "@/lib/data/auth";
import { demoMode } from "@/lib/data/mode";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { scheduleAccessBlock } from "@/lib/bionotifier/real";
import { buildIdempotencyKey } from "@/lib/bionotifier/signature";

export async function POST(_request: Request, context: RouteContext<"/api/memberships/[id]">) {
  if (demoMode) return Response.json({ error: "Use the demo dashboard." }, { status: 404 });
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) return Response.json({ error: "Invalid membership." }, { status: 422 });

  try {
    const denied = await requireOwner();
    if (denied) return denied;
    const admin = createAdminSupabaseClient();
    const { data: member, error } = await admin.from("memberships")
      .select("id, user_id, revoked_at, revoke_timer_id, profiles(bionotifier_uid)").eq("id", id).single();
    if (error) throw error;
    const pin = (member.profiles as unknown as { bionotifier_uid: string | null } | null)?.bionotifier_uid;
    const device = process.env.BIONOTIFIER_DEVICE_ID;
    if (pin && !device) return Response.json({ error: "Configure the eSSL device before revoking." }, { status: 503 });

    const revokedAt = member.revoked_at ?? new Date().toISOString();
    const update = await admin.from("memberships")
      .update({ status: "revoked", revoked_at: revokedAt })
      .eq("user_id", member.user_id).in("status", ["active", "expiring_soon", "expired"]);
    if (update.error) throw update.error;

    if (pin && device && !member.revoke_timer_id) {
      const result = await scheduleAccessBlock({
        deviceId: device, pin, startsAt: new Date(Date.parse(revokedAt) + 60_000).toISOString(),
        key: buildIdempotencyKey("space-revoke", revokedAt + member.user_id),
      });
      const saved = await admin.from("memberships").update({ revoke_timer_id: result.timer.id })
        .eq("user_id", member.user_id).eq("revoked_at", revokedAt);
      if (saved.error) throw saved.error;
    }
    return Response.json({ message: pin ? "Memberships revoked. BioNotifier block scheduled." : "Memberships revoked." });
  } catch {
    return Response.json({ error: "Could not confirm the device block. Review and retry." }, { status: 503 });
  }
}
