import { requireOwner } from "@/lib/data/auth";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { BioNotifierApiError, fetchHistoricalPunches } from "@/lib/bionotifier/real";

const reconcileSchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  device: z.string().optional(),
  pin: z.string().optional(),
  cursor: z.string().optional(),
});

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = reconcileSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid reconciliation date range.", issues: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
  if (isDemo) {
    return NextResponse.json(
      {
        mode: "demo",
        from: parsed.data.from,
        to: parsed.data.to,
        fetched: 0,
        deduplicated: 0,
        next_cursor: null,
      },
      { status: 200 }
    );
  }

  try {
    const denied = await requireOwner();
    if (denied) return denied;
    const result = await fetchHistoricalPunches(parsed.data);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof BioNotifierApiError) {
      return NextResponse.json(
        { error: err.message },
        {
          status: err.status,
          ...(err.retryAfterSeconds
            ? { headers: { "Retry-After": String(err.retryAfterSeconds) } }
            : {}),
        }
      );
    }
    return NextResponse.json({ error: "Reconciliation failed." }, { status: 500 });
  }
}
