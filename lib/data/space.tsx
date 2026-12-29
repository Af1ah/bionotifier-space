"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Alert, Button, Loader } from "@mantine/core";
import { createClient } from "@/lib/supabase/client";
import { computeLiveOccupancy, useDemoState } from "@/lib/demo/store";
import type { DemoState, Slot } from "@/lib/types";
import { demoMode } from "./mode";

type Scope = "public" | "owner" | "client";
type SpaceState = DemoState & { inside?: number };

const empty: SpaceState = {
  venueName: process.env.NEXT_PUBLIC_VENUE_NAME || "BioNotifier Space",
  activeClientUserId: "",
  profiles: [], slots: [], bookings: [], memberships: [], payments: [], accessLogs: [],
  devices: [], commands: [], webhookBatches: [],
  metrics: {
    readsUsedLastMin: 0, readsLimitPerMin: 60, writesUsedLastMin: 0, writesLimitPerMin: 15,
    localCacheHits: 0, idempotentReplays: 0, webhookBatchesReceived: 0, lastReconciledAt: null,
  },
};

async function loadSpace(scope: Scope): Promise<SpaceState> {
  const client = createClient();
  const slotsQuery = client.from("slots").select("*").order("start_time");
  const [slots, bookings, profiles, members, payments, occupancy, logs, batches, claims] = await Promise.all([
    slotsQuery,
    scope !== "public" && client.from("bookings").select("*").order("created_at", { ascending: false }),
    scope !== "public" && client.from("profiles").select("id, role, full_name, phone, bionotifier_uid"),
    scope !== "public" && client.from("memberships").select("*").order("valid_until", { ascending: false }),
    scope !== "public" && client.from("payments").select("*").order("created_at", { ascending: false }),
    scope !== "public" && client.from("space_occupancy").select("inside").single(),
    scope === "owner" && client.from("access_logs").select("*")
      .gte("punched_at", new Date(Date.now() - 86_400_000).toISOString()).order("punched_at", { ascending: false }),
    scope === "owner" && client.from("webhook_batches").select("*", { count: "exact" }).order("received_at", { ascending: false }).limit(8),
    scope !== "public" && client.auth.getClaims(),
  ]);
  for (const result of [slots, bookings, profiles, members, payments, occupancy, logs, batches, claims]) {
    if (result && result.error) throw result.error;
  }

  const people = new Map((profiles ? profiles.data ?? [] : []).map((row) => [row.id, row]));
  const bookingsById = new Map((bookings ? bookings.data ?? [] : []).map((row) => [row.id, row]));
  const now = Date.now();
  return {
    ...empty,
    activeClientUserId: claims ? claims.data?.claims?.sub ?? "" : "",
    inside: occupancy ? occupancy.data?.inside : undefined,
    webhookBatches: (batches ? batches.data ?? [] : []).map((row) => ({
      batchId: row.batch_id, event: row.event, punchCount: row.punch_count, accepted: true,
      receivedAt: row.received_at, signatureValid: true, deduplicatedCount: 0,
    })),
    metrics: { ...empty.metrics, webhookBatchesReceived: batches ? batches.count ?? 0 : 0 },
    slots: (slots.data ?? []).map((row): Slot => ({
      id: row.id, name: row.name, capacity: row.capacity, price: row.price, currency: "INR",
      startTime: row.start_time.slice(0, 5), endTime: row.end_time.slice(0, 5),
      durationDays: row.duration_days, autoApprove: row.auto_approve, description: row.description ?? "",
    })),
    bookings: (bookings ? bookings.data ?? [] : []).map((row) => ({
      id: row.id, slotId: row.slot_id, userId: row.user_id ?? "",
      userName: row.full_name, userPhone: row.phone, passType: row.pass_type,
      biophotoPath: row.biophoto_path, qrToken: row.qr_token, status: row.status,
      deviceSyncStatus: row.device_sync_status, createdAt: row.created_at,
    })),
    memberships: (members ? members.data ?? [] : []).map((row) => {
      const booking = bookingsById.get(row.booking_id);
      const person = people.get(row.user_id);
      const remaining = Date.parse(row.valid_until) - now;
      return {
        id: row.id, slotId: row.slot_id, userId: row.user_id,
        userName: booking?.full_name ?? person?.full_name ?? "Member",
        userPhone: booking?.phone ?? person?.phone ?? "",
        bionotifierUid: person?.bionotifier_uid ?? "",
        validFrom: row.valid_from, validUntil: row.valid_until,
        status: row.status === "revoked" ? "revoked" : remaining <= 0 ? "expired"
          : remaining <= 7 * 86_400_000 ? "expiring_soon" : "active",
        deviceBlocked: row.device_blocked,
      };
    }),
    payments: (payments ? payments.data ?? [] : []).map((row) => ({
      id: row.id, bookingId: row.booking_id, userId: row.user_id ?? "",
      userName: bookingsById.get(row.booking_id)?.full_name ?? "Member",
      amount: row.amount, currency: "INR", status: row.status,
      providerRef: row.provider_ref, paidAt: row.paid_at, createdAt: row.created_at,
    })),
    accessLogs: (logs ? logs.data ?? [] : []).map((row) => ({
      id: row.id, externalPunchId: row.external_punch_id, userId: row.user_id ?? "",
      userName: people.get(row.user_id)?.full_name ?? "",
      pin: row.pin, deviceId: row.device_id, serial: row.serial,
      direction: row.direction, rawStatus: row.raw_status, verify: row.verify, punchedAt: row.punched_at,
    })),
  };
}

const changed = "space-data-changed";
export function refreshSpace() {
  window.dispatchEvent(new Event(changed));
}

export function useSpaceData(scope: Scope) {
  const demo = useDemoState(demoMode);
  const [state, setState] = useState<SpaceState>(empty);
  const [loading, setLoading] = useState(!demoMode);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (demoMode) return;
    let active = true;
    let version = 0;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      const id = ++version;
      try {
        const updated = await loadSpace(scope);
        if (active && id === version) {
          setState(updated);
          setError(false);
        }
      } catch {
        if (active && id === version) setError(true);
      } finally {
        if (active && id === version) setLoading(false);
      }
    };
    function queue() {
      clearTimeout(timer);
      timer = setTimeout(refresh, 150);
    }

    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
      void refresh();
      return;
    }
    const client = createClient();
    const channel = client.channel(`space-${scope}`);
    for (const table of scope === "public" ? ["slots"] : ["space_occupancy", "slots", "bookings", "memberships", "payments"]) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, queue);
    }
    channel.subscribe((status) => { if (status === "SUBSCRIBED") queue(); });

    async function start() {
      if (scope === "client") {
        const result = await client.rpc("claim_space_bookings");
        if (result.error && active) {
          setLoading(false);
          setError(true);
          return;
        }
      }
      if (active) void refresh();
    }
    void start();
    window.addEventListener(changed, queue);
    window.addEventListener("focus", queue);
    const interval = setInterval(queue, 60_000);

    return () => {
      active = false;
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener(changed, queue);
      window.removeEventListener("focus", queue);
      void client.removeChannel(channel);
    };
  }, [scope]);

  return { state: demoMode ? demo : state, loading, error };
}

const SpaceContext = createContext<SpaceState>(empty);

export function SpaceData({ scope, children }: { scope: "owner" | "client"; children: ReactNode }) {
  const { state, loading, error } = useSpaceData(scope);
  if (loading) return <Loader aria-label="Loading dashboard" />;
  if (error) return <Alert color="red" title="Dashboard unavailable">
    <Button variant="subtle" onClick={refreshSpace}>Try again</Button>
  </Alert>;
  return <SpaceContext.Provider value={state}>{children}</SpaceContext.Provider>;
}

export function useSpaceState() {
  return useContext(SpaceContext);
}

export function readOccupancy(state: SpaceState) {
  if (state.inside === undefined) return computeLiveOccupancy(state);
  const capacity = Math.max(0, ...state.slots.map((slot) => slot.capacity));
  const ratio = capacity ? state.inside / capacity : 0;
  const status = ratio >= 0.75 ? { label: "Busy", color: "red" } : ratio >= 0.45
    ? { label: "Moderate", color: "yellow" } : { label: "Quiet", color: "teal" };
  return { inside: state.inside, capacity, ...status } as ReturnType<typeof computeLiveOccupancy>;
}

export { computePeakHours, isSnapshotFresh, useNowMs } from "@/lib/demo/store";
