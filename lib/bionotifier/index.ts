import {
  mockEnrollUser,
  mockRevokeUser,
  mockUpdateExpiry,
  type AdapterCommandResult,
  type EnrollUserInput,
} from "./mock";
import { queueDeviceCommand } from "./real";
import { buildIdempotencyKey } from "./signature";

export type { AdapterCommandResult, EnrollUserInput };

function isDemoMode(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE !== "false" || !process.env.BIONOTIFIER_API_KEY;
}

/**
 * Switchable BioNotifier adapter (mock.ts vs real.ts).
 * UI and server routes never branch on whether BioNotifier is mocked or live.
 */
export async function enrollUser(
  input: EnrollUserInput & { sourceEventId?: string }
): Promise<AdapterCommandResult> {
  if (isDemoMode() || !input.sourceEventId) {
    return mockEnrollUser(input);
  }

  const idempotencyKey = buildIdempotencyKey("enroll", `${input.deviceId}-${input.pin}`);
  const queued = await queueDeviceCommand({
    deviceId: input.deviceId,
    operation: "unblock_user",
    parameters: { pin: input.pin, source_event: input.sourceEventId },
    idempotencyKey,
  });

  return {
    id: queued.id,
    state: queued.state === "acknowledged" ? "acknowledged" : "queued",
    idempotencyKey,
    mode: "real",
    message: `Queued unblock_user for PIN ${input.pin} on device ${input.deviceId}.`,
  };
}

export async function updateExpiry(params: {
  deviceId: string;
  pin: string;
  validUntil: string;
}): Promise<AdapterCommandResult> {
  if (isDemoMode()) {
    return mockUpdateExpiry(params);
  }

  // Note: On ADMS, date validity uses the qualified operator workflow;
  // this schedules a fresh status check so application policy enforces expiry cleanly.
  const idempotencyKey = buildIdempotencyKey(
    "expiry",
    `${params.deviceId}-${params.pin}-${params.validUntil}`
  );
  const queued = await queueDeviceCommand({
    deviceId: params.deviceId,
    operation: "query_users",
    parameters: { pin: params.pin },
    idempotencyKey,
  });

  return {
    id: queued.id,
    state: queued.state === "acknowledged" ? "acknowledged" : "queued",
    idempotencyKey,
    mode: "real",
    message: `Refreshed ADMS user state for expiry tracking (PIN ${params.pin}).`,
  };
}

export async function revokeUser(params: {
  deviceId: string;
  pin: string;
  sourceEventId?: string;
  periodEventId?: string;
}): Promise<AdapterCommandResult> {
  if (isDemoMode() || !params.sourceEventId || !params.periodEventId) {
    return mockRevokeUser(params);
  }

  const idempotencyKey = buildIdempotencyKey(
    "block",
    `${params.deviceId}-${params.pin}-${params.sourceEventId}`
  );
  const queued = await queueDeviceCommand({
    deviceId: params.deviceId,
    operation: "block_user",
    parameters: {
      pin: params.pin,
      source_event: params.sourceEventId,
      period_event: params.periodEventId,
    },
    idempotencyKey,
  });

  return {
    id: queued.id,
    state: queued.state === "acknowledged" ? "acknowledged" : "queued",
    idempotencyKey,
    mode: "real",
    message: `Queued ADMS block_user for PIN ${params.pin}.`,
  };
}
