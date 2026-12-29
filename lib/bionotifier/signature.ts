import crypto from "node:crypto";

const MAX_TIMESTAMP_SKEW_SECONDS = 5 * 60; // 5 minutes per BioNotifier docs

export interface SignatureVerifyResult {
  valid: boolean;
  reason?: "missing_headers" | "stale_timestamp" | "invalid_signature";
}

/**
 * Verifies BioNotifier webhook authenticity:
 * HMAC-SHA256(X-BioNotifier-Timestamp + "." + originalRequestBytes, secret)
 * as lowercase hex, rejecting timestamps older than 5 minutes.
 */
export function verifyBioNotifierSignature(params: {
  rawBody: string;
  timestamp: string | null;
  signature: string | null;
  secret: string;
  nowSeconds?: number;
}): SignatureVerifyResult {
  const { rawBody, timestamp, signature, secret } = params;
  if (!timestamp || !signature || !secret) {
    return { valid: false, reason: "missing_headers" };
  }

  const parsedTs = Number(timestamp);
  const now = params.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (!Number.isFinite(parsedTs) || Math.abs(now - parsedTs) > MAX_TIMESTAMP_SKEW_SECONDS) {
    return { valid: false, reason: "stale_timestamp" };
  }

  const expectedHex = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expectedHex, "utf8");
  const receivedBuf = Buffer.from(signature.trim().toLowerCase(), "utf8");

  if (expectedBuf.length !== receivedBuf.length) {
    return { valid: false, reason: "invalid_signature" };
  }

  const valid = crypto.timingSafeEqual(expectedBuf, receivedBuf);
  return valid ? { valid: true } : { valid: false, reason: "invalid_signature" };
}

/** Maps ADMS/Matrix punch status integer to space direction (Frappe/eSSL default) */
export function decodePunchDirection(rawStatus: number): "IN" | "OUT" {
  if (rawStatus === 0 || rawStatus === 3 || rawStatus === 4) return "IN";
  if (rawStatus === 1 || rawStatus === 2 || rawStatus === 5) return "OUT";
  return "IN";
}

/** Builds a valid BioNotifier Idempotency-Key (16–100 chars: [a-zA-Z0-9_-]) */
export function buildIdempotencyKey(prefix: string, seed: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24) || "cmd";
  const digest = crypto.createHash("sha256").update(seed).digest("hex").slice(0, 24);
  return `${cleanPrefix}-${digest}`;
}
