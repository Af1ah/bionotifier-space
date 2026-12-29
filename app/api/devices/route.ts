import { z } from "zod";
import { requireOwner } from "@/lib/data/auth";
import { demoMode } from "@/lib/data/mode";
import { listBioNotifierDevices, registerBioNotifierDevice, testWebhookDelivery, BioNotifierApiError } from "@/lib/bionotifier/real";

const action = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("register"), name: z.string().trim().min(1).max(100),
    serial: z.string().trim().min(1).max(64),
    location: z.string().trim().min(1).max(100),
    vendor: z.enum(["adms", "matrix"]),
  }),
  z.object({ action: z.literal("test_webhook") }),
]);

export async function GET() {
  if (demoMode) return Response.json({ data: [] });
  try {
    const denied = await requireOwner();
    if (denied) return denied;
    const devices = await listBioNotifierDevices();
    return Response.json({ data: devices.data });
  } catch (error) {
    return failed(error);
  }
}

export async function POST(request: Request) {
  if (demoMode) return Response.json({ error: "Use the demo dashboard." }, { status: 404 });
  const input = action.safeParse(await request.json().catch(() => null));
  if (!input.success) return Response.json({ error: "Check the device details." }, { status: 422 });
  try {
    const denied = await requireOwner();
    if (denied) return denied;
    if (input.data.action === "test_webhook") {
      await testWebhookDelivery();
      return Response.json({ message: "Webhook test accepted. Check delivery in BioNotifier." });
    }
    const { vendor, serial } = input.data;
    if (vendor === "matrix" && !/^(?:[:-]*[0-9a-f]){12}[:-]*$/i.test(serial)) {
      return Response.json({ error: "Enter the Matrix terminal’s 12-digit LAN MAC address." }, { status: 422 });
    }
    const device = await registerBioNotifierDevice(input.data);
    return Response.json({
      message: "Device registration queued.",
      ...(vendor === "matrix" && device.connection ? { connection: device.connection } : {}),
    }, { status: 202, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return failed(error);
  }
}

function failed(error: unknown) {
  if (error instanceof BioNotifierApiError) {
    return Response.json({ error: error.message }, {
      status: [409, 422, 429].includes(error.status) ? error.status : 503,
      ...(error.retryAfterSeconds ? { headers: { "Retry-After": String(error.retryAfterSeconds) } } : {}),
    });
  }
  return Response.json({ error: "BioNotifier is unavailable." }, { status: 503 });
}
