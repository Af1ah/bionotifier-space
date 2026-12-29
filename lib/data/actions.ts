"use client";

import { notifications } from "@mantine/notifications";
import * as demo from "@/lib/demo/store";
import { createClient } from "@/lib/supabase/client";
import { demoMode } from "./mode";
import { refreshSpace } from "./space";
import type { Booking, Slot } from "@/lib/types";

export async function liveAction(path: string, body?: object) {
  const res = await fetch(path, {
    method: "POST",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  refreshSpace();
  if (!res.ok) throw new Error(data.error ?? data.message ?? "Try again.");
  return data;
}

export async function reportAction(action: () => Promise<{ message: string }>) {
  try {
    const result = await action();
    notifications.show({ message: result.message });
    return true;
  } catch (error) {
    notifications.show({ message: error instanceof Error ? error.message : "Try again.", color: "red" });
    return false;
  }
}

export function approveBooking(id: string) {
  return reportAction(async () => {
    if (!demoMode) return liveAction(`/api/approvals/${id}`, { action: "approve" });
    demo.approveBooking(id);
    return { message: "Booking approved. Device sync queued." };
  });
}

export function rejectBooking(id: string) {
  return reportAction(async () => {
    if (!demoMode) return liveAction(`/api/approvals/${id}`, { action: "reject" });
    demo.rejectBooking(id);
    return { message: "Booking rejected." };
  });
}

export function markPaymentPaidAndEnroll(paymentId: string, bookingId: string) {
  return reportAction(async () => {
    if (!demoMode) return liveAction(`/api/approvals/${bookingId}`, { action: "mark_paid", paymentId });
    demo.markPaymentPaidAndEnroll(paymentId);
    return { message: "Payment recorded. Device sync queued." };
  });
}

export function revokeMembership(id: string) {
  return reportAction(async () => {
    if (!demoMode) return liveAction(`/api/memberships/${id}`);
    return demo.runSafeAdmsBlock(id);
  });
}

export function syncPendingDevices() {
  return reportAction(async () => {
    if (!demoMode) return liveAction("/api/devices/sync");
    const count = demo.runExpiryEnforcementSweep();
    return { message: count ? `Checked ${count} expired memberships.` : "No expired memberships to check." };
  });
}

export function saveSlot(input: Omit<Slot, "id" | "description" | "currency">, id?: string) {
  return reportAction(async () => {
    if (demoMode) {
      if (id) demo.updateSlot(id, input);
      else demo.addSlot(input);
    } else {
      const slots = createClient().from("slots");
      const row = {
        name: input.name.trim(), capacity: input.capacity, price: input.price, duration_days: input.durationDays,
        start_time: input.startTime, end_time: input.endTime, auto_approve: input.autoApprove,
      };
      const { error, data } = await (id ? slots.update(row).eq("id", id) : slots.insert(row)).select("id").single();
      if (error || !data) throw new Error("Check the slot details and try again.");
      refreshSpace();
    }
    return { message: id ? "Slot saved." : "Slot added." };
  });
}

export async function submitBooking(input: {
  requestId: string;
  fullName: string; phone: string; email: string; slotId: string; passType: Booking["passType"]; photo: File | null;
}): Promise<Booking["status"]> {
  if (demoMode) return demo.createPublicBooking({ ...input, biophotoPath: null }).status;
  const form = new FormData();
  form.set("fullName", input.fullName);
  form.set("phone", input.phone);
  form.set("email", input.email);
  form.set("slotId", input.slotId);
  form.set("passType", input.passType);
  if (input.photo && input.passType === "biometric") form.set("photo", input.photo);
  const response = await fetch("/api/bookings/public", {
    method: "POST", headers: { "Idempotency-Key": input.requestId }, body: form,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "Could not submit booking.");
  return result.booking.status;
}

export function renewMembership() {
  return reportAction(async () => {
    if (!demoMode) return liveAction("/api/memberships/renew");
    demo.requestDemoRenewal();
    return { message: "Renewal requested. Check Payments for the amount due." };
  });
}

function refreshDevicePeriods(deviceId: string) {
  demo.queueSimulatedCommand({
    deviceId,
    operation: "query_access_periods",
    reason: "Read device access periods",
  });
  notifications.show({ message: "Access period read queued." });
}

export const ownerDeviceControls = demoMode ? {
  metrics: true,
  enrollment: null,
  expiry: { label: "Sweep expired", action: syncPendingDevices, refreshPeriods: refreshDevicePeriods },
} : {
  metrics: false,
  enrollment: {
    refresh: syncPendingDevices,
    check: (id: string) => reportAction(() => liveAction(`/api/approvals/${id}`, { action: "sync" })),
  },
  expiry: null,
};

export const demoControls = demoMode ? {
  reset: demo.resetDemoState,
  punch: demo.simulateWebhookPunch,
} : null;
