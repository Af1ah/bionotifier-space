import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { buildIdempotencyKey } from "@/lib/bionotifier/signature";
import {
  BioNotifierApiError, createDeviceUser, getAccessTimers, getDeviceUserBatch, sendFacePhoto,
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

export async function processEnrollment(
  admin: Admin,
  bookingId: string,
  { respectSchedule = false } = {},
): Promise<string> {
  const reference = await admin.from("bookings").select("user_id").eq("id", bookingId).single();
  const userId = reference.data?.user_id;
  if (reference.error || !userId) throw new Error("Approve a linked booking before enrolling.");

  const now = new Date().toISOString();
  const expiresAt = leaseTime(now);
  const lease = await admin.from("profiles")
    .update({ device_lease_until: expiresAt })
    .eq("id", userId)
    .or(`device_lease_until.is.null,device_lease_until.lt.${now}`)
    .select("id").maybeSingle();
  if (lease.error) throw lease.error;
  if (!lease.data) return "Device sync already in progress.";

  try {
    // A worker waiting for the lease may have read the booking before a previous upload completed.
    const current = await admin.from("bookings").select("*").eq("id", bookingId).eq("user_id", userId).single();
    const booking = current.data;
    if (current.error || !booking || booking.status !== "approved") {
      throw new Error("Approve a linked booking before enrolling.");
    }
    if (booking.pass_type !== "biometric") return "Membership active. QR access is pending.";
    if (!booking.biophoto_path) return "Membership active. Arrange in-person biometric enrollment.";
    if (booking.device_sync_status === "synced") return "Biometric access is already synced.";
    if (booking.photo_queued_at) {
      return "Face photo queued. Set the user's expiry on the terminal. The first face punch confirms sync.";
    }
    if (respectSchedule && (booking.device_sync_status !== "pending"
      || (booking.device_job_after && Date.parse(booking.device_job_after) > Date.now()))) {
      return "Device sync is not due.";
    }

    const device = deviceId();
    const pinResult = await admin.rpc("reserve_terminal_pin", { p_user: userId });
    if (pinResult.error || typeof pinResult.data !== "string") throw new Error("Could not assign device PIN.");
    const pin = pinResult.data;

    const memberships = await admin.from("memberships").select("id, valid_until, status, access_timer_id, revoke_timer_id")
      .eq("user_id", userId).order("valid_until", { ascending: false });
    if (memberships.error || !memberships.data?.length) throw new Error("No active membership to sync.");
    const latest = memberships.data.find((membership) =>
      ["active", "expiring_soon"].includes(membership.status) && membership.valid_until > now);
    if (!latest) throw new Error("No active membership to sync.");
    const legacyTimerIds = new Set(memberships.data.flatMap((membership) =>
      [membership.access_timer_id, membership.revoke_timer_id].filter(Boolean)));
    if (legacyTimerIds.size) {
      const { data: timers } = await getAccessTimers(device, pin);
      if (timers.some((timer) => legacyTimerIds.has(timer.id)
        && ["scheduled", "blocking", "blocked", "unblocking"].includes(timer.state))) {
        await updateBooking(admin, bookingId, { device_sync_status: "failed" });
        return "Review the existing access timer in BioNotifier before applying native validity.";
      }
    }

    const previous = await admin.from("bookings").select("id")
      .eq("user_id", userId).eq("device_sync_status", "synced")
      .eq("enrollment_device_id", device).neq("id", bookingId).limit(1).maybeSingle();
    if (previous.error) throw previous.error;
    if (previous.data) {
      await updateBooking(admin, bookingId, { device_sync_status: "synced", enrollment_device_id: device });
      return "Existing face credential retained. Update the user's expiry on the terminal.";
    }

    if (!booking.enrollment_batch_id) {
      const batch = await createDeviceUser({
        deviceId: device, pin, name: booking.full_name,
        key: buildIdempotencyKey("space-user", bookingId),
      });
      await updateBooking(admin, bookingId, { enrollment_batch_id: batch.id, device_job_after: nextAttempt() });
      return "Membership active. Device user queued.";
    }

    const batch = await getDeviceUserBatch(booking.enrollment_batch_id);
    if (batch.state === "pending" || batch.state === "processing") {
      await updateBooking(admin, bookingId, { device_job_after: nextAttempt() });
      return "Waiting for BioNotifier to prepare the device user.";
    }
    if (batch.succeeded !== 1) {
      await updateBooking(admin, bookingId, { device_sync_status: "failed" });
      return "BioNotifier could not create the device user. Inspect the batch in BioNotifier.";
    }

    const photo = await admin.storage.from("biophotos").download(booking.biophoto_path);
    if (photo.error || !photo.data) throw new Error("The private booking photo could not be read.");
    const queuedAt = new Date().toISOString();
    const content = Buffer.from(await photo.data.arrayBuffer()).toString("base64");
    try {
      await sendFacePhoto(device, pin, content);
    } catch (error) {
      if (!(error instanceof BioNotifierApiError) || ![400, 413, 415, 422].includes(error.status)) throw error;
      await updateBooking(admin, bookingId, { device_sync_status: "failed" });
      return "BioNotifier rejected the face photo. Check the photo in BioNotifier or arrange in-person enrollment.";
    }
    await updateBooking(admin, bookingId, { photo_queued_at: queuedAt, enrollment_device_id: device, device_sync_status: "pending" });
    return "Face photo queued. Set the user's expiry on the terminal. The first face punch confirms sync.";
  } catch (error) {
    if (respectSchedule) {
      const retryAfter = error instanceof BioNotifierApiError ? error.retryAfterSeconds ?? 0 : 0;
      const retryAt = new Date(Date.now() + Math.max(300, retryAfter) * 1000).toISOString();
      await updateBooking(admin, bookingId, { device_job_after: retryAt });
    }
    throw error;
  } finally {
    await admin.from("profiles").update({ device_lease_until: null })
      .eq("id", userId).eq("device_lease_until", expiresAt);
  }
}

function leaseTime(start: string) {
  return new Date(Date.parse(start) + 60_000).toISOString();
}

async function updateBooking(admin: Admin, id: string, patch: Record<string, string>) {
  const { error } = await admin.from("bookings").update(patch).eq("id", id);
  if (error) throw error;
}
