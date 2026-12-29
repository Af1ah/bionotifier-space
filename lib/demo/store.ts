"use client";

import { useSyncExternalStore } from "react";
import type {
  AdmsOperation,
  Booking,
  CommandState,
  DemoState,
  DeviceCommand,
  Payment,
  Slot,
} from "@/lib/types";
import { createSeedState } from "./seed";

const STORAGE_KEY = "bionotifier-space-demo-v1";
const ADMS_SNAPSHOT_MAX_AGE_MS = 5 * 60 * 1000;

let memoryState: DemoState | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function makeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function makeIdempotencyKey(prefix: string, seed: string): string {
  const clean = seed.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32);
  return `${prefix}-${clean}-${Date.now().toString(36)}`.slice(0, 64);
}

export function loadDemoState(): DemoState {
  if (memoryState) return memoryState;
  if (typeof window === "undefined") {
    memoryState = createSeedState();
    return memoryState;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      memoryState = JSON.parse(raw) as DemoState;
      return memoryState;
    }
  } catch {
    // ignore storage parse failures and reset to seed
  }
  memoryState = createSeedState();
  persist(memoryState);
  return memoryState;
}

function persist(next: DemoState) {
  memoryState = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota issues
    }
  }
  emit();
}

function update(updater: (prev: DemoState) => DemoState) {
  const next = updater(loadDemoState());
  persist(next);
}

export function useNowMs(): number | null {
  return useSyncExternalStore(
    (cb) => {
      const id = window.setInterval(cb, 30_000);
      return () => window.clearInterval(id);
    },
    () => Date.now(),
    () => null
  );
}

export function useDemoState(enabled = true): DemoState {
  return useSyncExternalStore(
    (cb) => {
      if (!enabled) return () => {};
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => enabled ? loadDemoState() : serverSnapshot,
    () => serverSnapshot
  );
}

const serverSnapshot = createSeedState();

export function computeLiveOccupancy(state: DemoState): {
  inside: number;
  capacity: number;
  label: "Quiet" | "Moderate" | "Busy";
  color: "teal" | "yellow" | "red";
} {
  // Latest punch per user determines whether they are currently inside
  const latestByPin = new Map<string, "IN" | "OUT">();
  const sorted = [...state.accessLogs].sort(
    (a, b) => new Date(a.punchedAt).getTime() - new Date(b.punchedAt).getTime()
  );
  for (const log of sorted) {
    latestByPin.set(log.pin, log.direction);
  }
  let inside = 0;
  for (const dir of latestByPin.values()) {
    if (dir === "IN") inside += 1;
  }
  const capacity = state.slots.reduce((max, s) => Math.max(max, s.capacity), 40);
  const ratio = capacity > 0 ? inside / capacity : 0;
  if (ratio >= 0.75) return { inside, capacity, label: "Busy", color: "red" };
  if (ratio >= 0.45) return { inside, capacity, label: "Moderate", color: "yellow" };
  return { inside, capacity, label: "Quiet", color: "teal" };
}

export function computePeakHours(state: DemoState): Array<{ hour: number; label: string; count: number }> {
  const hours = [6, 7, 8, 9, 10, 17, 18, 19, 20, 21];
  const counts = new Map<number, number>();
  for (const h of hours) counts.set(h, 0);

  for (const log of state.accessLogs) {
    if (log.direction !== "IN") continue;
    const h = new Date(log.punchedAt).getHours();
    if (counts.has(h)) {
      counts.set(h, (counts.get(h) ?? 0) + 1);
    }
  }

  return hours.map((h) => ({
    hour: h,
    label: h > 12 ? `${h - 12}p` : h === 12 ? "12p" : `${h}a`,
    count: counts.get(h) ?? 0,
  }));
}

export function isSnapshotFresh(iso?: string, nowMs?: number): boolean {
  if (!iso) return false;
  const now = nowMs ?? Date.now();
  return now - new Date(iso).getTime() < ADMS_SNAPSHOT_MAX_AGE_MS;
}

export function resetDemoState() {
  const seed = createSeedState();
  persist(seed);
}

export function recordLocalCacheHit() {
  update((prev) => ({
    ...prev,
    metrics: {
      ...prev.metrics,
      localCacheHits: prev.metrics.localCacheHits + 1,
    },
  }));
}

/** Public booking creation (respects slot.autoApprove) */
export function createPublicBooking(input: {
  fullName: string;
  phone: string;
  slotId: string;
  passType: "biometric" | "qr";
  biophotoPath: string | null;
}): Booking {
  const state = loadDemoState();
  const slot = state.slots.find((s) => s.id === input.slotId) ?? state.slots[0];
  const newUserId = `u-${Date.now().toString(36)}`;
  const pin = String(1056 + state.bookings.length).padStart(5, "0");
  const bookingId = `bk-${Date.now().toString(36)}`;
  const now = new Date().toISOString();

  const booking: Booking = {
    id: bookingId,
    userId: newUserId,
    userName: input.fullName.trim(),
    userPhone: input.phone.trim(),
    slotId: slot.id,
    passType: input.passType,
    biophotoPath: input.biophotoPath,
    qrToken: `BN-QR-${pin}-${input.fullName.trim().slice(0, 5).toUpperCase().replace(/[^A-Z0-9]/g, "")}`,
    status: slot.autoApprove ? "approved" : "pending",
    deviceSyncStatus: "pending",
    createdAt: now,
  };

  const payment: Payment = {
    id: `pay-${Date.now().toString(36)}`,
    bookingId,
    userId: newUserId,
    userName: booking.userName,
    amount: slot.price,
    currency: slot.currency,
    status: slot.autoApprove ? "paid" : "pending",
    providerRef: slot.autoApprove ? `AUTO-${pin}` : null,
    createdAt: now,
  };

  update((prev) => ({
    ...prev,
    bookings: [booking, ...prev.bookings],
    payments: [payment, ...prev.payments],
  }));

  if (slot.autoApprove) approveBooking(booking.id);

  return booking;
}

/** Queues an ADMS command with Idempotency-Key deduplication */
export function queueSimulatedCommand(input: {
  deviceId: string;
  operation: AdmsOperation;
  reason: string;
  targetPin?: string;
  parameters?: Record<string, string>;
  idempotencyKey?: string;
}): { command: DeviceCommand; replayed: boolean } {
  const prev = loadDemoState();
  const key =
    input.idempotencyKey ?? makeIdempotencyKey(input.operation, `${input.deviceId}-${input.targetPin ?? "dev"}`);

  const existing = prev.commands.find((c) => c.idempotencyKey === key);
  if (existing) {
    update((s) => ({
      ...s,
      metrics: {
        ...s.metrics,
        idempotentReplays: s.metrics.idempotentReplays + 1,
      },
    }));
    return { command: existing, replayed: true };
  }

  const now = new Date();
  const command: DeviceCommand = {
    id: makeUuid(),
    deviceId: input.deviceId,
    operation: input.operation,
    parameters: input.parameters,
    idempotencyKey: key,
    state: "queued",
    returnCode: null,
    errorCode: null,
    reason: input.reason,
    targetPin: input.targetPin,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + 15 * 60 * 1000).toISOString(),
    updatedAt: now.toISOString(),
    pollAttempts: 0,
  };

  update((s) => ({
    ...s,
    commands: [command, ...s.commands].slice(0, 50),
    metrics: {
      ...s.metrics,
      writesUsedLastMin: Math.min(s.metrics.writesLimitPerMin, s.metrics.writesUsedLastMin + 1),
    },
  }));

  // Simulate bounded polling progression (queued -> delivered -> acknowledged)
  if (typeof window !== "undefined") {
    window.setTimeout(() => {
      advanceCommandState(command.id, "delivered");
    }, 550);
    window.setTimeout(() => {
      advanceCommandState(command.id, "acknowledged");
    }, 1250);
  }

  return { command, replayed: false };
}

function advanceCommandState(commandId: string, nextState: CommandState) {
  update((prev) => {
    const cmd = prev.commands.find((c) => c.id === commandId);
    if (!cmd) return prev;
    if (cmd.state === "acknowledged" || cmd.state === "failed" || cmd.state === "expired") {
      return prev; // Never poll or overwrite terminal states
    }

    const now = new Date().toISOString();
    const observationId =
      nextState === "acknowledged" &&
      (cmd.operation === "query_users" || cmd.operation === "query_access_periods")
        ? `evt-${cmd.operation === "query_users" ? "usr" : "period"}-${Date.now().toString(36)}`
        : cmd.observationEventId;

    const commands = prev.commands.map((c) =>
      c.id === commandId
        ? {
            ...c,
            state: nextState,
            returnCode: nextState === "acknowledged" ? 0 : c.returnCode,
            observationEventId: observationId,
            pollAttempts: c.pollAttempts + 1,
            updatedAt: now,
          }
        : c
    );

    const devices = prev.devices.map((d) => {
      if (d.id !== cmd.deviceId) return d;
      if (nextState === "acknowledged" && cmd.operation === "query_access_periods") {
        return {
          ...d,
          lastCheckedAt: now,
          lastSeenAt: now,
          lastPeriodSnapshotId: observationId,
          lastPeriodSnapshotAt: now,
        };
      }
      if (nextState === "acknowledged" && cmd.operation === "check") {
        return { ...d, lastCheckedAt: now, lastSeenAt: now, syncState: "ready" as const };
      }
      return d;
    });

    const memberships = prev.memberships.map((m) => {
      if (nextState === "acknowledged" && cmd.operation === "query_users" && m.bionotifierUid === cmd.targetPin) {
        return { ...m, lastUserSnapshotId: observationId, lastUserSnapshotAt: now };
      }
      if (nextState === "acknowledged" && cmd.operation === "block_user" && m.bionotifierUid === cmd.targetPin) {
        return { ...m, deviceBlocked: true, status: "revoked" as const };
      }
      if (nextState === "acknowledged" && cmd.operation === "unblock_user" && m.bionotifierUid === cmd.targetPin) {
        return { ...m, deviceBlocked: false };
      }
      return m;
    });

    const bookings = prev.bookings.map((b) =>
      nextState === "acknowledged" && b.lastCommandId === commandId
        ? { ...b, deviceSyncStatus: "synced" as const }
        : b
    );

    return { ...prev, commands, devices, memberships, bookings };
  });
}

/** Owner approves booking -> queues ADMS command & marks enrollment synced when ACKed */
export function approveBooking(bookingId: string) {
  const prev = loadDemoState();
  const booking = prev.bookings.find((b) => b.id === bookingId);
  if (!booking) return;

  if (prev.memberships.some((m) => m.id === booking.id)) return;
  const slot = prev.slots.find((candidate) => candidate.id === booking.slotId);
  if (!slot) return;
  const pin = prev.memberships.find((m) => m.userId === booking.userId)?.bionotifierUid
    ?? booking.qrToken.match(/\d{5}/)?.[0] ?? String(1056 + prev.memberships.length).padStart(5, "0");
  const start = Math.max(Date.now(), ...prev.memberships
    .filter((member) => member.userId === booking.userId && member.status !== "revoked")
    .map((member) => Date.parse(member.validUntil)));
  const { command } = booking.passType === "biometric" ? queueSimulatedCommand({
    deviceId: prev.devices[0].id,
    operation: "unblock_user",
    reason: `Approve & enroll ${booking.userName} on ${prev.devices[0].name}`,
    targetPin: pin,
    idempotencyKey: `demo-approval-${bookingId}`,
  }) : { command: undefined };

  update((state) => ({
    ...state,
    bookings: state.bookings.map((item) => item.id === bookingId
      ? { ...item, status: "approved", deviceSyncStatus: "pending", lastCommandId: command?.id } : item),
    memberships: [{
      id: booking.id, userId: booking.userId, userName: booking.userName, userPhone: booking.userPhone,
      bionotifierUid: pin, slotId: slot.id, validFrom: new Date(start).toISOString(),
      validUntil: new Date(start + slot.durationDays * 86_400_000).toISOString(),
      status: "active", deviceBlocked: false,
    }, ...state.memberships],
  }));
}

export function rejectBooking(bookingId: string) {
  update((s) => ({
    ...s,
    bookings: s.bookings.map((b) => (b.id === bookingId ? { ...b, status: "rejected" } : b)),
  }));
}

export function markPaymentPaidAndEnroll(paymentId: string) {
  const prev = loadDemoState();
  const payment = prev.payments.find((p) => p.id === paymentId);
  if (!payment) return;

  update((s) => ({
    ...s,
    payments: s.payments.map((p) =>
      p.id === paymentId
        ? { ...p, status: "paid", providerRef: p.providerRef ?? `CASH-${Date.now().toString().slice(-6)}` }
        : p
    ),
  }));
  approveBooking(payment.bookingId);
}

/**
 * Safe ADMS block workflow (mirrors BioNotifier docs):
 * Requires fresh (<5m) user snapshot AND daily period snapshot before dispatching block_user.
 */
export function runSafeAdmsBlock(membershipId: string): {
  mode: "blocked" | "refreshing_snapshots";
  message: string;
} {
  const state = loadDemoState();
  const member = state.memberships.find((m) => m.id === membershipId);
  const device = state.devices[0];
  if (!member || !device) return { mode: "refreshing_snapshots", message: "Member or device not found." };

  const hasFreshPeriod = isSnapshotFresh(device.lastPeriodSnapshotAt);
  const hasFreshUser = isSnapshotFresh(member.lastUserSnapshotAt);

  if (!hasFreshPeriod || !hasFreshUser) {
    if (!hasFreshPeriod) {
      queueSimulatedCommand({
        deviceId: device.id,
        operation: "query_access_periods",
        reason: `Pre-block ADMS snapshot: refresh daily periods`,
      });
    }
    if (!hasFreshUser) {
      queueSimulatedCommand({
        deviceId: device.id,
        operation: "query_users",
        targetPin: member.bionotifierUid,
        parameters: { pin: member.bionotifierUid },
        reason: `Pre-block ADMS snapshot: read PIN ${member.bionotifierUid}`,
      });
    }
    return {
      mode: "refreshing_snapshots",
      message: "ADMS snapshot stale (>5m). Queued read-before-block commands first — click Block again once acknowledged.",
    };
  }

  const { command } = queueSimulatedCommand({
    deviceId: device.id,
    operation: "block_user",
    targetPin: member.bionotifierUid,
    parameters: {
      pin: member.bionotifierUid,
      source_event: member.lastUserSnapshotId!,
      period_event: device.lastPeriodSnapshotId!,
    },
    reason: `Enforce expiry / revoke access for ${member.userName} (PIN ${member.bionotifierUid})`,
    idempotencyKey: makeIdempotencyKey("block", `${membershipId}-${member.lastUserSnapshotId}`),
  });

  update((s) => ({
    ...s,
    memberships: s.memberships.map((m) =>
      m.id === membershipId ? { ...m, expiryBlockCommandId: command.id } : m
    ),
  }));

  return {
    mode: "blocked",
    message: `Queued ADMS block_user for PIN ${member.bionotifierUid} using fresh snapshots.`,
  };
}

/** Sweeps expired memberships and queues block commands once (no duplicate spam) */
export function runExpiryEnforcementSweep(): number {
  const state = loadDemoState();
  const expired = state.memberships.filter(
    (m) => new Date(m.validUntil).getTime() < Date.now() && !m.deviceBlocked && !m.expiryBlockCommandId
  );
  let queued = 0;
  for (const m of expired) {
    runSafeAdmsBlock(m.id);
    queued += 1;
  }
  return queued;
}

export function toggleSlotAutoApprove(slotId: string) {
  update((s) => ({
    ...s,
    slots: s.slots.map((slot) =>
      slot.id === slotId ? { ...slot, autoApprove: !slot.autoApprove } : slot
    ),
  }));
}

export function updateSlot(slotId: string, patch: Partial<Omit<Slot, "id">>) {
  update((s) => ({
    ...s,
    slots: s.slots.map((slot) => (slot.id === slotId ? { ...slot, ...patch } : slot)),
  }));
}

export function addSlot(input: {
  name: string;
  capacity: number;
  price: number;
  startTime: string;
  endTime: string;
  durationDays: number;
  autoApprove: boolean;
  description?: string;
}): Slot {
  const slot: Slot = {
    id: `slot-${Date.now().toString(36)}`,
    name: input.name.trim(),
    capacity: Math.max(1, Math.floor(input.capacity)),
    price: Math.max(0, Math.floor(input.price)),
    currency: "INR",
    startTime: input.startTime,
    endTime: input.endTime,
    durationDays: Math.max(1, Math.floor(input.durationDays)),
    autoApprove: input.autoApprove,
    description: input.description?.trim() ?? "",
  };
  update((s) => ({ ...s, slots: [...s.slots, slot] }));
  return slot;
}

export function registerDemoDevice(input: {
  name: string;
  serial: string;
  location: string;
  vendor?: "adms" | "matrix";
}) {
  const now = new Date().toISOString();
  const device = {
    id: String(15 + loadDemoState().devices.length),
    name: input.name.trim(),
    serial: input.serial.trim(),
    vendor: input.vendor ?? ("adms" as const),
    location: input.location.trim(),
    syncState: "pending" as const,
    lastSeenAt: null,
    lastCheckedAt: now,
    userCount: 0,
    maxUserCount: 3000,
  };
  update((s) => ({
    ...s,
    devices: [...s.devices, device],
  }));
  queueSimulatedCommand({
    deviceId: device.id,
    operation: "check",
    reason: `Initial connectivity check for ${device.name}`,
  });
  return device;
}

export function simulateWebhookTest() {
  const nowIso = new Date().toISOString();
  update((prev) => ({
    ...prev,
    webhookBatches: [
      {
        batchId: makeUuid(),
        event: "webhook.test" as const,
        punchCount: 0,
        accepted: true,
        receivedAt: nowIso,
        signatureValid: true,
        deduplicatedCount: 0,
      },
      ...prev.webhookBatches,
    ].slice(0, 20),
    metrics: {
      ...prev.metrics,
      webhookBatchesReceived: prev.metrics.webhookBatchesReceived + 1,
    },
  }));
}

/** Simulates a signed BioNotifier punch.created webhook batch (idempotent!) */
export function simulateWebhookPunch(direction?: "IN" | "OUT") {
  const state = loadDemoState();
  const activeMembers = state.memberships.filter((m) => !m.deviceBlocked);
  const member =
    activeMembers[Math.floor(Math.random() * activeMembers.length)] ?? state.memberships[0];

  const dir: "IN" | "OUT" = direction ?? (Math.random() > 0.35 ? "IN" : "OUT");
  const nowIso = new Date().toISOString();
  const batchId = makeUuid();
  const externalPunchId = `fp-${Date.now().toString(16)}-${member.bionotifierUid}`;

  update((prev) => {
    const alreadyExists = prev.accessLogs.some((l) => l.externalPunchId === externalPunchId);
    const nextLogs = alreadyExists
      ? prev.accessLogs
      : [
          {
            id: makeUuid(),
            externalPunchId,
            userId: member.userId,
            userName: member.userName,
            pin: member.bionotifierUid,
            deviceId: prev.devices[0].id,
            serial: prev.devices[0].serial,
            direction: dir,
            rawStatus: dir === "IN" ? 0 : 1,
            verify: dir === "IN" ? 15 : 1,
            punchedAt: nowIso,
          },
          ...prev.accessLogs,
        ];

    return {
      ...prev,
      accessLogs: nextLogs,
      webhookBatches: [
        {
          batchId,
          event: "punch.created" as const,
          punchCount: 1,
          accepted: true,
          receivedAt: nowIso,
          signatureValid: true,
          deduplicatedCount: alreadyExists ? 1 : 0,
        },
        ...prev.webhookBatches,
      ].slice(0, 20),
      devices: prev.devices.map((d, idx) =>
        idx === 0 ? { ...d, lastSeenAt: nowIso } : d
      ),
      metrics: {
        ...prev.metrics,
        webhookBatchesReceived: prev.metrics.webhookBatchesReceived + 1,
        localCacheHits: prev.metrics.localCacheHits + 1,
      },
    };
  });
}

export function requestDemoRenewal() {
  const state = loadDemoState();
  const userId = state.activeClientUserId;
  const member = state.memberships.find((membership) => membership.userId === userId && membership.status !== "revoked");
  const slot = state.slots.find((item) => item.id === member?.slotId);
  if (!member || !slot) throw new Error("Book a slot before renewing.");
  if (state.bookings.some((booking) => booking.userId === userId && booking.status === "pending")) return;
  const now = new Date().toISOString();
  const id = makeUuid();
  const booking: Booking = {
    id, userId, userName: member.userName, userPhone: member.userPhone, slotId: slot.id,
    passType: "biometric", biophotoPath: null, qrToken: makeUuid(), status: "pending",
    deviceSyncStatus: "pending", createdAt: now,
  };
  update((current) => ({
    ...current,
    bookings: [booking, ...current.bookings],
    payments: [{ id: makeUuid(), bookingId: id, userId, userName: member.userName, amount: slot.price,
      currency: slot.currency, status: "pending", providerRef: null, createdAt: now }, ...current.payments],
  }));
}
