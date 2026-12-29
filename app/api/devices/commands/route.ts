import { requireOwner } from "@/lib/data/auth";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { buildIdempotencyKey } from "@/lib/bionotifier/signature";
import { BioNotifierApiError, queueDeviceCommand } from "@/lib/bionotifier/real";

const ALLOWED_ADMS_OPS = [
  "check",
  "info",
  "query_users",
  "sync_time",
  "get_time",
  "get_capacity",
  "log",
  "unlock_door",
  "clear_alarm",
  "query_access_groups",
  "query_access_periods",
  "set_access_group",
  "set_access_period",
  "set_user_access_group",
  "block_user",
  "unblock_user",
] as const;

const commandSchema = z.object({
  deviceId: z.string().min(1).max(64),
  operation: z.enum(ALLOWED_ADMS_OPS),
  parameters: z.record(z.string(), z.string()).optional(),
  idempotencyKey: z.string().min(16).max(100).optional(),
});

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = commandSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid device command payload.", issues: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const key =
    parsed.data.idempotencyKey ??
    buildIdempotencyKey(
      parsed.data.operation,
      `${parsed.data.deviceId}-${JSON.stringify(parsed.data.parameters ?? {})}`
    );

  const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
  if (isDemo) {
    return NextResponse.json(
      {
        mode: "demo",
        deviceId: parsed.data.deviceId,
        operation: parsed.data.operation,
        idempotencyKey: key,
        state: "queued",
      },
      { status: 202 }
    );
  }

  try {
    const denied = await requireOwner();
    if (denied) return denied;
    const queued = await queueDeviceCommand({
      deviceId: parsed.data.deviceId,
      operation: parsed.data.operation,
      parameters: parsed.data.parameters,
      idempotencyKey: key,
    });
    return NextResponse.json({ ...queued, idempotencyKey: key }, { status: 202 });
  } catch (err) {
    if (err instanceof BioNotifierApiError) {
      return NextResponse.json(
        { error: err.message },
        {
          status: err.status,
          ...(err.retryAfterSeconds
            ? { headers: { "Retry-After": String(err.retryAfterSeconds) } }
            : {}),
        }
      );
    }
    return NextResponse.json({ error: "Failed to queue device command." }, { status: 500 });
  }
}
