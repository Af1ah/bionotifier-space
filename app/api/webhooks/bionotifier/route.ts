import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { demoMode } from "@/lib/data/mode";
import { verifyBioNotifierSignature } from "@/lib/bionotifier/signature";
import { createPunchDirectionResolver } from "@/lib/bionotifier/punch-direction";

const punchSchema = z.object({
  id: z.string().min(1),
  device_id: z.string().min(1),
  serial: z.string().min(1),
  pin: z.string().min(1), // exact PIN preserving leading zeros
  at: z.iso.datetime({ offset: true }), // RFC 3339 UTC timestamp
  status: z.number().int().min(0).max(255),
  verify: z.number().int().min(0).max(255),
  work_code: z.number().int().nullable(),
});

const webhookPayloadSchema = z.object({
  event: z.enum(["punch.created", "webhook.test"]),
  batch_id: z.string().min(1),
  punches: z.array(punchSchema).max(100),
});

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const secret = process.env.BIONOTIFIER_WEBHOOK_SECRET ?? "";
  const timestamp = request.headers.get("x-bionotifier-timestamp");
  const signature = request.headers.get("x-bionotifier-signature");

  if (demoMode || !secret) {
    return NextResponse.json({ error: "Punch webhook unavailable." }, { status: 503 });
  }
  const check = verifyBioNotifierSignature({ rawBody, timestamp, signature, secret });
  if (!check.valid) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Malformed JSON payload." }, { status: 400 });
  }

  const parsed = webhookPayloadSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid BioNotifier webhook payload.", issues: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const { event, batch_id: batchId, punches } = parsed.data;

  // Test events must NOT create attendance records, only return exact ACK
  if (event === "webhook.test") {
    return NextResponse.json({ accepted: true, batch_id: batchId }, { status: 200 });
  }

  let directionFor: ReturnType<typeof createPunchDirectionResolver>;
  try {
    directionFor = createPunchDirectionResolver({
      allowedIds: process.env.BIONOTIFIER_PUNCH_DEVICE_IDS || process.env.BIONOTIFIER_DEVICE_ID,
      entryIds: process.env.BIONOTIFIER_ENTRY_DEVICE_IDS,
      exitIds: process.env.BIONOTIFIER_EXIT_DEVICE_IDS,
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Configure the venue's punch devices." },
      { status: 503 });
  }

  try {
    const admin = createAdminSupabaseClient();
    const { error } = await admin.rpc("ingest_space_punches", {
      p_batch: batchId,
      p_punches: punches.flatMap((punch) => {
        const direction = directionFor(punch.device_id, punch.status);
        if (!direction) return [];
        return [{
          external_punch_id: punch.id,
          pin: punch.pin,
          device_id: punch.device_id,
          serial: punch.serial,
          direction,
          raw_status: punch.status,
          verify: punch.verify,
          punched_at: punch.at,
        }];
      }),
    });
    if (error) throw error;
  } catch {
    return NextResponse.json({ error: "Punch persistence unavailable." }, { status: 503 });
  }

  // Required BioNotifier ACK format (plain 2xx without exact batch_id fails delivery!)
  return NextResponse.json({ accepted: true, batch_id: batchId }, { status: 200 });
}
