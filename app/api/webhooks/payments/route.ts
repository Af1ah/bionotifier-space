import { after } from "next/server";
import { z } from "zod";
import { verifyBioNotifierSignature } from "@/lib/bionotifier/signature";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { demoMode } from "@/lib/data/mode";
import { processEnrollment } from "@/lib/data/device-jobs";

const paymentSchema = z.object({
  paymentId: z.uuid(),
  bookingId: z.uuid(),
  providerRef: z.string().trim().min(1).max(128),
  status: z.enum(["paid", "failed"]),
});

export async function POST(request: Request) {
  const secret = process.env.PAYMENTS_WEBHOOK_SECRET;
  if (demoMode || !secret) return Response.json({ error: "Payment webhook unavailable." }, { status: 503 });

  const rawBody = await request.text();
  const check = verifyBioNotifierSignature({
    rawBody, secret,
    timestamp: request.headers.get("x-payment-timestamp"),
    signature: request.headers.get("x-payment-signature"),
  });
  if (!check.valid) return Response.json({ error: "Invalid signature." }, { status: 401 });

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = paymentSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Invalid payment event." }, { status: 422 });

  try {
    const { paymentId, bookingId, providerRef, status } = parsed.data;
    const admin = createAdminSupabaseClient();
    const payment = await admin.rpc("record_space_payment", {
      p_payment: paymentId, p_booking: bookingId, p_reference: providerRef, p_status: status,
    });
    if (payment.error) throw payment.error;
    if (!payment.data) return Response.json({ error: "Payment does not match booking." }, { status: 409 });

    if (status === "failed") return Response.json({ accepted: true });
    const activation = await admin.rpc("activate_booking", { p_booking: bookingId, p_auto_only: true });
    if (activation.error) throw activation.error;
    if (activation.data === "approved" && process.env.BIONOTIFIER_DEVICE_ID && process.env.BIONOTIFIER_API_KEY) {
      after(async () => {
        try {
          await processEnrollment(admin, bookingId, { respectSchedule: true });
        } catch {
          console.error("Automatic enrollment could not advance for a paid booking.");
        }
      });
    }
    return Response.json({ accepted: true, bookingStatus: activation.data });
  } catch {
    return Response.json({ error: "Try delivering the payment event again." }, { status: 503 });
  }
}
