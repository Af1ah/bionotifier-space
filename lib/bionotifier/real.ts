import {
  TERMINAL_COMMAND_STATES,
  type AdmsOperation,
  type CommandState,
  type DeviceRecord,
  type DeviceVendor,
} from "@/lib/types";

const BASE_URL = process.env.BIONOTIFIER_URL ?? "https://bionotifier.in";
const API_KEY = process.env.BIONOTIFIER_API_KEY ?? "";

/** Snapshot freshness required by BioNotifier ADMS block_user/unblock_user */
export const ADMS_SNAPSHOT_MAX_AGE_MS = 5 * 60 * 1000;

export function isSnapshotFresh(isoTimestamp?: string | null, nowMs = Date.now()): boolean {
  if (!isoTimestamp) return false;
  const age = nowMs - new Date(isoTimestamp).getTime();
  return Number.isFinite(age) && age >= 0 && age < ADMS_SNAPSHOT_MAX_AGE_MS;
}

export function isTerminalCommandState(state: CommandState): boolean {
  return TERMINAL_COMMAND_STATES.has(state);
}

/**
 * Shared in-flight read deduplication so concurrent dashboard refreshes
 * coalesce into a single BioNotifier API call.
 */
const inflightReads = new Map<string, Promise<unknown>>();

export class BioNotifierApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly retryAfterSeconds?: number
  ) {
    super(message);
    this.name = "BioNotifierApiError";
  }
}

async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  dedupeKey?: string
): Promise<T> {
  if (!API_KEY) {
    throw new BioNotifierApiError("BIONOTIFIER_API_KEY is not configured on the server.", 500);
  }

  const run = async (): Promise<T> => {
    const res = await fetch(`${BASE_URL}/api/v1${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${API_KEY}`,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers ?? {}),
      },
      cache: "no-store",
      signal: init.signal ?? AbortSignal.timeout(10_000),
    });

    if (res.status === 429) {
      const retryAfter = Number(res.headers.get("Retry-After") ?? "60");
      throw new BioNotifierApiError(
        `BioNotifier rate limit hit. Retry after ${retryAfter}s.`,
        429,
        Number.isFinite(retryAfter) ? retryAfter : 60
      );
    }

    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new BioNotifierApiError(
        body?.error ?? `BioNotifier API error (${res.status})`,
        res.status
      );
    }

    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  };

  if (!dedupeKey) return run();

  const existing = inflightReads.get(dedupeKey) as Promise<T> | undefined;
  if (existing) return existing;

  const promise = run().finally(() => {
    inflightReads.delete(dedupeKey);
  });
  inflightReads.set(dedupeKey, promise);
  return promise;
}

/* ── Devices ─────────────────────────────────────────────────────────── */

export async function listBioNotifierDevices(): Promise<{ data: DeviceRecord[] }> {
  const result = await apiFetch<{ data: Array<{
    id: string; name: string; serial: string; vendor: DeviceVendor; location: string;
    sync_state: DeviceRecord["syncState"]; last_seen_at: string | null;
  }> }>("/devices", { method: "GET" }, "devices:list");
  return { data: result.data.map((device) => ({
    id: device.id, name: device.name, serial: device.serial, vendor: device.vendor,
    location: device.location, syncState: device.sync_state, lastSeenAt: device.last_seen_at,
    lastCheckedAt: null, userCount: 0, maxUserCount: 0,
  })) };
}

export async function registerBioNotifierDevice(input: {
  name: string;
  serial: string;
  location: string;
  vendor?: DeviceVendor;
}): Promise<{ id: string; sync_state: "pending" | "ready" | "failed" }> {
  return apiFetch("/devices", {
    method: "POST",
    body: JSON.stringify({
      name: input.name,
      serial: input.serial,
      location: input.location,
      vendor: input.vendor ?? "adms",
    }),
  });
}

/* ── Device Commands ─────────────────────────────────────────────────── */

export async function queueDeviceCommand(params: {
  deviceId: string;
  operation: AdmsOperation | string;
  idempotencyKey: string;
  parameters?: Record<string, string>;
}): Promise<{ id: string; state: CommandState }> {
  return apiFetch(`/devices/${encodeURIComponent(params.deviceId)}/commands`, {
    method: "POST",
    headers: {
      "Idempotency-Key": params.idempotencyKey,
    },
    body: JSON.stringify({
      operation: params.operation,
      ...(params.parameters ? { parameters: params.parameters } : {}),
    }),
  });
}

export async function listDeviceCommands(deviceId: string) {
  return apiFetch<{
    data: Array<{
      id: string;
      operation: string;
      state: CommandState;
      created_at: string;
      expires_at: string;
      return_code: number | null;
      error_code: string | null;
    }>;
  }>(`/devices/${encodeURIComponent(deviceId)}/commands`, { method: "GET" });
}

export async function getDeviceCommandResult(deviceId: string, commandId: string) {
  return apiFetch<{
    id: string;
    state: CommandState;
    result: {
      observations?: Array<{
        event_id: string;
        kind: "users" | "access_groups" | "access_periods" | "device_info";
        observed_at: string;
        data: Record<string, unknown>;
      }>;
    } | null;
  }>(
    `/devices/${encodeURIComponent(deviceId)}/commands/${encodeURIComponent(commandId)}/result`,
    { method: "GET" }
  );
}

/**
 * Bounded exponential-backoff polling helper for pending device commands.
 * Stops immediately once a terminal state is reached or maxAttempts is hit.
 */
export async function pollCommandUntilTerminal(params: {
  deviceId: string;
  commandId: string;
  maxAttempts?: number;
  initialDelayMs?: number;
}) {
  const maxAttempts = Math.min(8, Math.max(1, params.maxAttempts ?? 5));
  let delay = params.initialDelayMs ?? 1500;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const res = await getDeviceCommandResult(params.deviceId, params.commandId);
    if (isTerminalCommandState(res.state)) {
      return { ...res, attempts: attempt, timedOut: false };
    }
    if (attempt < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, delay));
      delay = Math.min(15_000, Math.round(delay * 1.8));
    }
  }

  return { id: params.commandId, state: "delivered" as CommandState, result: null, attempts: maxAttempts, timedOut: true };
}

/* ── Device Users & Historical Punches ───────────────────────────────── */

export async function listDeviceUsers(params?: { device?: string; cursor?: string }) {
  const qs = new URLSearchParams();
  if (params?.device) qs.set("device", params.device);
  if (params?.cursor) qs.set("cursor", params.cursor);
  const query = qs.toString();

  return apiFetch<{
    data: Array<{
      id: string;
      pin?: string;
      name: string | null;
      active?: boolean | null;
      expires_on?: string | null;
      state?: "pending" | "ready" | "failed";
    }>;
    next_cursor: string | null;
  }>(`/employees${query ? `?${query}` : ""}`, { method: "GET" });
}

export async function fetchHistoricalPunches(params: {
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
  device?: string;
  pin?: string;
  cursor?: string;
}) {
  const qs = new URLSearchParams({ from: params.from, to: params.to });
  if (params.device) qs.set("device", params.device);
  if (params.pin) qs.set("pin", params.pin);
  if (params.cursor) qs.set("cursor", params.cursor);

  return apiFetch<{
    data: Array<{
      id: string;
      at: string;
      pin: string;
      employee: string | null;
      device: string;
      status: number;
    }>;
    next_cursor: string | null;
  }>(`/punches?${qs.toString()}`, { method: "GET" });
}

/* ── Webhooks (config, test, retry) ──────────────────────────────────── */

export async function getWebhookConfig() {
  return apiFetch<{
    endpoint: string | null;
    enabled: boolean;
    username: string | null;
    pending_count: number;
    batches: Array<{
      id: string;
      state: "pending" | "sending" | "sent" | "failed";
      count: number;
      attempts: number;
      error_code: string;
      http_status: number;
      message: string;
      created_at: string;
      retry_at: string | null;
    }>;
  }>("/webhook", { method: "GET" });
}

export async function updateWebhookConfig(input: {
  endpoint: string;
  enabled: boolean;
  secret?: string;
  username?: string;
  password?: string;
}) {
  return apiFetch("/webhook", {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function testWebhookDelivery() {
  return apiFetch<{ code: string; message: string; http_status?: number }>(
    "/webhook/test",
    { method: "POST" }
  );
}

export async function retryWebhookBatch(batchId: string) {
  return apiFetch<{ accepted: boolean }>("/webhook/retry", {
    method: "POST",
    body: JSON.stringify({ id: batchId }),
  });
}

export function createDeviceUser(input: { deviceId: string; pin: string; name: string; key: string }) {
  return apiFetch<{ id: string; state: string }>("/users/bulk", {
    method: "POST",
    headers: { "Idempotency-Key": input.key },
    body: JSON.stringify({ device_id: input.deviceId, atomic: true, users: [{ pin: input.pin, name: input.name }] }),
  });
}

export function getDeviceUserBatch(id: string) {
  return apiFetch<{ state: string; succeeded: number }>(`/users/bulk/${encodeURIComponent(id)}`);
}

export function sendFacePhoto(deviceId: string, pin: string, content: string) {
  return apiFetch<{ state: "queued" }>(`/users/${encodeURIComponent(pin)}/photo`, {
    method: "POST",
    body: JSON.stringify({ device_id: deviceId, content }),
  });
}

export function scheduleAccessBlock(input: { deviceId: string; pin: string; startsAt: string; key: string }) {
  return apiFetch<{ timer: { id: string } }>(`/users/${encodeURIComponent(input.pin)}/access`, {
    method: "POST",
    headers: { "Idempotency-Key": input.key },
    body: JSON.stringify({ device_id: input.deviceId, action: "block", starts_at: input.startsAt }),
  });
}

export async function getAccessTimers(deviceId: string, pin: string) {
  const query = new URLSearchParams({ device_id: deviceId });
  return apiFetch<{ data: Array<{ id: string; state: string }> }>(
    `/users/${encodeURIComponent(pin)}/access/timers?${query}`
  );
}

export async function cancelScheduledBlock(pin: string, timerId: string) {
  await apiFetch<unknown>(`/users/${encodeURIComponent(pin)}/access/timers/${encodeURIComponent(timerId)}`, {
    method: "DELETE",
  });
}
