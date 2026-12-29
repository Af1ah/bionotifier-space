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
    if (input.data.vendor === "matrix") {
      return Response.json({ error: "Register Matrix in BioNotifier to receive terminal credentials." }, { status: 422 });
    }
    await registerBioNotifierDevice(input.data);
    return Response.json({ message: "Device registration queued." }, { status: 202 });
  } catch (error) {
    return failed(error);
  }
}

function failed(error: unknown) {
  return Response.json({ error: error instanceof BioNotifierApiError ? error.message : "BioNotifier is unavailable." },
    { status: error instanceof BioNotifierApiError && error.status === 429 ? 429 : 503 });
}
