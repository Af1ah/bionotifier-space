import { buildIdempotencyKey } from "./signature";

export interface EnrollUserInput {
  deviceId: string;
  pin: string;
  fullName: string;
  biophotoPath?: string | null;
  qrToken?: string | null;
  validUntil: string;
}

export interface AdapterCommandResult {
  id: string;
  state: "queued" | "acknowledged";
  idempotencyKey: string;
  mode: "mock" | "real";
  message: string;
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Mock BioNotifier adapter used when NEXT_PUBLIC_DEMO_MODE=true.
 * Simulates a 500ms device gateway round-trip without hitting real hardware.
 */
export async function mockEnrollUser(input: EnrollUserInput): Promise<AdapterCommandResult> {
  await delay(500);
  const idempotencyKey = buildIdempotencyKey("mock-enroll", `${input.deviceId}-${input.pin}`);
  return {
    id: `mock-cmd-${Date.now().toString(36)}`,
    state: "acknowledged",
    idempotencyKey,
    mode: "mock",
    message: `Mock enrolled PIN ${input.pin} (${input.fullName}) until ${input.validUntil}.`,
  };
}

export async function mockUpdateExpiry(params: {
  deviceId: string;
  pin: string;
  validUntil: string;
}): Promise<AdapterCommandResult> {
  await delay(500);
  const idempotencyKey = buildIdempotencyKey(
    "mock-expiry",
    `${params.deviceId}-${params.pin}-${params.validUntil}`
  );
  return {
    id: `mock-cmd-${Date.now().toString(36)}`,
    state: "acknowledged",
    idempotencyKey,
    mode: "mock",
    message: `Mock updated expiry for PIN ${params.pin} to ${params.validUntil}.`,
  };
}

export async function mockRevokeUser(params: {
  deviceId: string;
  pin: string;
}): Promise<AdapterCommandResult> {
  await delay(500);
  const idempotencyKey = buildIdempotencyKey("mock-revoke", `${params.deviceId}-${params.pin}`);
  return {
    id: `mock-cmd-${Date.now().toString(36)}`,
    state: "acknowledged",
    idempotencyKey,
    mode: "mock",
    message: `Mock blocked PIN ${params.pin} on device ${params.deviceId}.`,
  };
}
