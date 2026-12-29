import { randomUUID } from "node:crypto";
import { z } from "zod";
import { checkPublicBookingRateLimit } from "@/lib/rate-limit";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { demoMode } from "@/lib/data/mode";

const bookingSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{7,24}$/)
    .transform((phone) => phone.replace(/[^0-9]/g, ""))
    .pipe(z.string().min(7).max(15)),
  email: z.email().max(254).transform((email) => email.toLowerCase()),
  slotId: z.uuid(),
  passType: z.enum(["biometric", "qr"]),
});

const photoTypes = {
  "image/jpeg": { extension: "jpg", valid: (bytes: Buffer) => bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) },
  "image/png": { extension: "png", valid: (bytes: Buffer) => bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) },
  "image/webp": { extension: "webp", valid: (bytes: Buffer) => bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP" },
};

export async function POST(request: Request) {
  if (demoMode) return Response.json({ error: "Demo bookings are saved on this device." }, { status: 404 });

  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const ipLimit = await checkPublicBookingRateLimit(`ip:${ip}`);
    if (!ipLimit.allowed) return limited(ipLimit.resetAt);
    if (Number(request.headers.get("content-length")) > 2_200_000) {
      return Response.json({ error: "Choose a photo under 2 MiB." }, { status: 413 });
    }

    const form = await request.formData().catch(() => null);
    const parsed = bookingSchema.safeParse(form && Object.fromEntries(form));
    if (!parsed.success) {
      return Response.json({ error: "Enter a valid name, phone, email and slot." }, { status: 422 });
    }
    const { fullName, phone, email, slotId, passType } = parsed.data;
    const phoneLimit = await checkPublicBookingRateLimit(`phone:${phone}`);
    if (!phoneLimit.allowed) return limited(phoneLimit.resetAt);

    const id = randomUUID();
    const admin = createAdminSupabaseClient();
    let path: string | null = null;
    const photo = form?.get("photo");
    if (passType === "biometric" && photo instanceof File) {
      const format = photoTypes[photo.type as keyof typeof photoTypes];
      if (!format || photo.size > 2 * 1024 * 1024 || !format.valid(Buffer.from(await photo.slice(0, 12).arrayBuffer()))) {
        return Response.json({ error: "Choose a JPEG, PNG or WebP photo under 2 MiB." }, { status: 422 });
      }
      path = `bookings/${id}.${format.extension}`;
      const { error } = await admin.storage.from("biophotos").upload(path, photo, { contentType: photo.type });
      if (error) return Response.json({ error: "Photo upload failed. Please try again." }, { status: 503 });
    }

    const { error } = await admin.rpc("reserve_space", {
      p_id: id, p_slot: slotId, p_name: fullName, p_phone: phone, p_email: email,
      p_pass_type: passType, p_photo: path,
    });
    if (error) {
      // Keep the object if the database connection dropped after an uncertain commit.
      if (path && (error.code === "P0001" || error.code === "P0002")) {
        await admin.storage.from("biophotos").remove([path]);
      }
      if (error.code === "P0001") return Response.json({ error: "This slot is full." }, { status: 409 });
      if (error.code === "P0002") return Response.json({ error: "This slot is no longer available." }, { status: 404 });
      return Response.json({ error: "Booking could not be confirmed. Please try again." }, { status: 503 });
    }
    return Response.json({ booking: { id, status: "pending" } }, { status: 201 });
  } catch {
    return Response.json({ error: "Booking is temporarily unavailable." }, { status: 503 });
  }
}

function limited(resetAt: number) {
  return Response.json({ error: "Too many attempts. Try again in a few minutes." }, {
    status: 429,
    headers: { "Retry-After": String(Math.max(1, Math.ceil((resetAt - Date.now()) / 1000))) },
  });
}
