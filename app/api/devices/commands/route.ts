import { requireOwner } from "@/lib/data/auth";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { buildIdempotencyKey } from "@/lib/bionotifier/signature";
import { demoMode } from "@/lib/data/mode";
import { BioNotifierApiError, getDeviceCommandResult, queueDeviceCommand } from "@/lib/bionotifier/real";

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

const commandFields = {
  deviceId: z.string().min(1).max(64),
  idempotencyKey: z.string().regex(/^[a-zA-Z0-9_-]{16,100}$/).optional(),
};
const commandSchema = z.discriminatedUnion("operation", [
  z.object({
    ...commandFields,
    operation: z.enum(ALLOWED_ADMS_OPS),
    parameters: z.record(z.string(), z.string()).optional(),
  }),
  z.object({
    ...commandFields,
    deviceId: z.string().regex(/^[1-9][0-9]{0,17}$/),
    operation: z.literal("set_user_validity"),
    parameters: z.strictObject({
      user_id: z.string().trim().min(1).max(64),
      expires_on: z.iso.date().refine((date) => date >= "2000-01-01" && date <= "2037-12-31"),
    }),
  }),
]);

const statusSchema = z.object({
  deviceId: z.string().regex(/^[1-9][0-9]{0,17}$/),
  commandId: z.uuid(),
});

export async function GET(request: NextRequest) {
  if (demoMode) return NextResponse.json({ error: "Use the demo dashboard." }, { status: 404 });
  const parsed = statusSchema.safeParse({
    deviceId: request.nextUrl.searchParams.get("deviceId"),
    commandId: request.nextUrl.searchParams.get("commandId"),
  });
  if (!parsed.success) return NextResponse.json({ error: "Invalid command reference." }, { status: 422 });
  try {
    const denied = await requireOwner();
    if (denied) return denied;
    const result = await getDeviceCommandResult(parsed.data.deviceId, parsed.data.commandId);
    return NextResponse.json({ id: result.id, state: result.state }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return failed(error);
  }
}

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

  if (demoMode) {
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
  } catch (error) {
    return failed(error);
  }
}

function failed(error: unknown) {
  if (error instanceof BioNotifierApiError) {
    return NextResponse.json({ error: error.message }, {
      status: error.status,
      ...(error.retryAfterSeconds ? { headers: { "Retry-After": String(error.retryAfterSeconds) } } : {}),
    });
  }
  return NextResponse.json({ error: "Device command unavailable." }, { status: 503 });
}
