import { z } from "zod";
import { requireOwner } from "@/lib/data/auth";
import { demoMode } from "@/lib/data/mode";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { processEnrollment } from "@/lib/data/device-jobs";

const actionSchema = z.object({
  action: z.enum(["approve", "reject", "mark_paid", "sync"]).default("approve"),
  paymentId: z.uuid().optional(),
});

export async function POST(request: Request, context: RouteContext<"/api/approvals/[id]">) {
  if (demoMode) return Response.json({ error: "Use the demo dashboard." }, { status: 404 });
  const { id } = await context.params;
  const input = actionSchema.safeParse(await request.json().catch(() => null));
  if (!z.uuid().safeParse(id).success || !input.success) {
    return Response.json({ error: "Invalid booking action." }, { status: 422 });
  }

  try {
    const denied = await requireOwner();
    if (denied) return denied;
    const admin = createAdminSupabaseClient();
    const { action, paymentId } = input.data;
    if (action === "reject") {
      const updated = await admin.from("bookings").update({ status: "rejected" })
        .eq("id", id).eq("status", "pending").select("id").maybeSingle();
      if (updated.error) throw updated.error;
      if (!updated.data) return Response.json({ error: "Booking is no longer pending." }, { status: 409 });
      return Response.json({ message: "Booking rejected." });
    }

    if (action === "mark_paid") {
      if (!paymentId) return Response.json({ error: "Choose a payment." }, { status: 422 });
      const booking = await admin.from("bookings").select("status").eq("id", id).maybeSingle();
      if (booking.error) throw booking.error;
      if (!booking.data || booking.data.status === "rejected") {
        return Response.json({ error: "This booking cannot accept a payment." }, { status: 409 });
      }
      const payment = await admin.rpc("record_space_payment", {
        p_payment: paymentId, p_booking: id, p_status: "paid", p_reference: `MANUAL-${paymentId}`,
      });
      if (payment.error) throw payment.error;
      if (!payment.data) return Response.json({ error: "Payment already recorded or unavailable." }, { status: 409 });
    }

    const activation = await admin.rpc("activate_booking", { p_booking: id });
    if (activation.error) throw activation.error;
    if (activation.data !== "approved") {
      const messages: Record<string, string> = {
        awaiting_account: "The member must sign in with the booking email before access can be activated.",
        awaiting_payment: "Record payment before approving this booking.",
        slot_full: "The slot is full.",
        rejected: "This booking was rejected.",
      };
      return Response.json({ message: messages[String(activation.data)] ?? "Booking is pending." }, {
        status: action === "mark_paid" ? 202 : 409,
      });
    }

    if (action === "sync") {
      const { error } = await admin.from("bookings").update({ device_sync_status: "pending" })
        .eq("id", id).eq("device_sync_status", "failed");
      if (error) throw error;
    }

    try {
      return Response.json({ message: await processEnrollment(admin, id) });
    } catch {
      return Response.json({
        message: "Membership active. Device sync is pending. Check device configuration and sync status.",
      }, { status: 202 });
    }
  } catch {
    return Response.json({ error: "Could not update the booking." }, { status: 503 });
  }
}
