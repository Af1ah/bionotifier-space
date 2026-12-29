import { timingSafeEqual } from "node:crypto";
import { requireOwner } from "@/lib/data/auth";
import { demoMode } from "@/lib/data/mode";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { processEnrollment } from "@/lib/data/device-jobs";

async function run() {
  const admin = createAdminSupabaseClient();
  const now = new Date().toISOString();
  const { data, error } = await admin.from("bookings").select("id")
    .eq("status", "approved").eq("device_sync_status", "pending").eq("pass_type", "biometric")
    .not("biophoto_path", "is", null).is("photo_queued_at", null)
    .or(`device_job_after.is.null,device_job_after.lt.${now}`)
    .order("device_job_after", { ascending: true, nullsFirst: true }).limit(3);
  if (error) throw error;

  let failed = 0;
  for (const { id } of data) {
    try {
      await processEnrollment(admin, id);
    } catch {
      failed += 1;
      await admin.from("bookings").update({ device_job_after: new Date(Date.now() + 300_000).toISOString() }).eq("id", id);
    }
  }
  return Response.json({ message: `Checked ${data.length} device jobs. ${failed} will retry.` });
}

export async function GET(request: Request) {
  if (demoMode) return Response.json({ error: "Live device sync unavailable." }, { status: 404 });
  const secret = process.env.CRON_SECRET;
  const expected = Buffer.from(`Bearer ${secret ?? ""}`);
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  if (!secret || expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }
  try {
    return await run();
  } catch {
    return Response.json({ error: "Device sync unavailable." }, { status: 503 });
  }
}

export async function POST() {
  if (demoMode) return Response.json({ error: "Use the demo dashboard." }, { status: 404 });
  try {
    const denied = await requireOwner();
    return denied ?? await run();
  } catch {
    return Response.json({ error: "Device sync unavailable." }, { status: 503 });
  }
}
