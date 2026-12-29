import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { buildIdempotencyKey } from "@/lib/bionotifier/signature";
import {
  cancelScheduledBlock, createDeviceUser, getAccessTimers, getDeviceUserBatch,
  scheduleAccessBlock, sendFacePhoto,
} from "@/lib/bionotifier/real";

type Admin = ReturnType<typeof createAdminSupabaseClient>;

function deviceId() {
  const id = process.env.BIONOTIFIER_DEVICE_ID;
  if (!id) throw new Error("Set BIONOTIFIER_DEVICE_ID to the registered eSSL device ID.");
  return id;
}

function nextAttempt() {
  return new Date(Date.now() + 60_000).toISOString();
}

export async function processEnrollment(admin: Admin, bookingId: string): Promise<string> {
  const bookingResult = await admin.from("bookings").select("*").eq("id", bookingId).single();
  const booking = bookingResult.data;
  if (bookingResult.error || !booking || booking.status !== "approved" || !booking.user_id) {
    throw new Error("Approve a linked booking before enrolling.");
  }
  if (booking.pass_type !== "biometric") return "Membership active. QR access is pending.";
  if (!booking.biophoto_path) return "Membership active. Arrange in-person biometric enrollment.";

  const device = deviceId();
  const now = new Date().toISOString();
  const lease = await admin.from("profiles")
    .update({ device_lease_until: leaseTime(now) })
    .eq("id", booking.user_id)
    .or(`device_lease_until.is.null,device_lease_until.lt.${now}`)
    .select("id").maybeSingle();
  if (lease.error) throw lease.error;
  if (!lease.data) return "Device sync already in progress.";

  try {
    const pinResult = await admin.rpc("reserve_terminal_pin", { p_user: booking.user_id });
    if (pinResult.error || typeof pinResult.data !== "string") throw new Error("Could not assign device PIN.");
    const pin = pinResult.data;

    const memberships = await admin.from("memberships").select("id, valid_until, status, access_timer_id, revoke_timer_id")
      .eq("user_id", booking.user_id).order("valid_until", { ascending: false });
    if (memberships.error || !memberships.data?.length) throw new Error("No active membership to sync.");
    const latest = memberships.data.find((membership) =>
      ["active", "expiring_soon"].includes(membership.status) && membership.valid_until > now);
    if (!latest) throw new Error("No active membership to sync.");
    const priorTimers = memberships.data.filter((membership) =>
      membership.id !== latest.id && (membership.access_timer_id || membership.revoke_timer_id));
    const previous = await admin.from("bookings").select("id")
      .eq("user_id", booking.user_id).eq("device_sync_status", "synced")
      .eq("enrollment_device_id", device).neq("id", bookingId).limit(1).maybeSingle();
    if (previous.error) throw previous.error;
    const previousFace = Boolean(previous.data);

    if (priorTimers.length) {
      const { data: timers } = await getAccessTimers(device, pin);
      if (priorTimers.some((membership) => timers.some((timer) =>
        [membership.access_timer_id, membership.revoke_timer_id].includes(timer.id)
          && ["blocking", "blocked"].includes(timer.state)))) {
        await updateBooking(admin, bookingId, { device_sync_status: "failed" });
        return "An existing block has started. Restore access in BioNotifier, then retry.";
      }

      // Schedule the new expiry before cancelling the old one.
      if (!latest.access_timer_id) {
        latest.access_timer_id = await ensureExpiryTimer(admin, device, pin, latest.id, latest.valid_until);
      }
      for (const membership of priorTimers) {
        for (const timerId of [membership.access_timer_id, membership.revoke_timer_id]) {
          if (timerId && timers.some((timer) => timer.id === timerId && timer.state === "scheduled")) {
            await cancelScheduledBlock(pin, timerId);
          }
        }
        const { error } = await admin.from("memberships")
          .update({ access_timer_id: null, revoke_timer_id: null }).eq("id", membership.id);
        if (error) throw error;
      }
    }

    if (previousFace) {
      if (!latest.access_timer_id) await ensureExpiryTimer(admin, device, pin, latest.id, latest.valid_until);
      await updateBooking(admin, bookingId, { device_sync_status: "synced", enrollment_device_id: device });
      return "Existing face credential retained. Access expiry updated.";
    }

    if (!booking.enrollment_batch_id) {
      const batch = await createDeviceUser({
        deviceId: device, pin, name: booking.full_name,
        key: buildIdempotencyKey("space-user", bookingId),
      });
      await updateBooking(admin, bookingId, { enrollment_batch_id: batch.id, device_job_after: nextAttempt() });
      return "Membership active. Device user queued.";
    }

    if (booking.photo_queued_at) return "Face photo queued. The first face punch confirms sync.";
    const batch = await getDeviceUserBatch(booking.enrollment_batch_id);
    if (batch.state === "pending" || batch.state === "processing") {
      await updateBooking(admin, bookingId, { device_job_after: nextAttempt() });
      return "Waiting for BioNotifier to prepare the device user.";
    }
    if (batch.succeeded !== 1) {
      await updateBooking(admin, bookingId, { device_sync_status: "failed" });
      return "BioNotifier could not create the device user. Inspect the batch in BioNotifier.";
    }

    if (!latest.access_timer_id) await ensureExpiryTimer(admin, device, pin, latest.id, latest.valid_until);

    const photo = await admin.storage.from("biophotos").download(booking.biophoto_path);
    if (photo.error || !photo.data) throw new Error("The private booking photo could not be read.");
    const queuedAt = new Date().toISOString();
    await sendFacePhoto(device, pin, Buffer.from(await photo.data.arrayBuffer()).toString("base64"));
    await updateBooking(admin, bookingId, { photo_queued_at: queuedAt, enrollment_device_id: device, device_sync_status: "pending" });
    return "Face photo queued. The first face punch confirms sync.";
  } finally {
    await admin.from("profiles").update({ device_lease_until: null })
      .eq("id", booking.user_id).eq("device_lease_until", leaseTime(now));
  }
}

function leaseTime(start: string) {
  return new Date(Date.parse(start) + 60_000).toISOString();
}

async function updateBooking(admin: Admin, id: string, patch: Record<string, string>) {
  const { error } = await admin.from("bookings").update(patch).eq("id", id);
  if (error) throw error;
}

async function ensureExpiryTimer(admin: Admin, device: string, pin: string, membershipId: string, validUntil: string) {
  const result = await scheduleAccessBlock({
    deviceId: device, pin, startsAt: validUntil,
    key: buildIdempotencyKey("space-expiry", membershipId),
  });
  const { error } = await admin.from("memberships").update({ access_timer_id: result.timer.id }).eq("id", membershipId);
  if (error) throw error;
  return result.timer.id;
}
