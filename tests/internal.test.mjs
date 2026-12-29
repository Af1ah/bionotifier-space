import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

import {
  verifyBioNotifierSignature,
  buildIdempotencyKey,
} from "../lib/bionotifier/signature.ts";
import { createPunchDirectionResolver, decodePunchDirection } from "../lib/bionotifier/punch-direction.ts";
import { formatTerminalExpiry } from "../lib/bionotifier/validity.ts";
import {
  LIST_PAGE_SIZE,
  MAX_LIST_LIMIT,
  MAX_SEARCH_LEN,
  sanitizeSearch,
  escapeLikePattern,
  clampPageSize,
  allowListValue,
  paginateSlice,
} from "../lib/list-utils.ts";

test("verifyBioNotifierSignature accepts valid HMAC-SHA256 within 5 minutes", () => {
  const secret = "test_secret_key_with_at_least_32_characters_1234";
  const now = Math.floor(Date.now() / 1000);
  const rawBody = JSON.stringify({ event: "webhook.test", batch_id: "b-1", punches: [] });
  const signature = crypto
    .createHmac("sha256", secret)
    .update(`${now}.${rawBody}`)
    .digest("hex");

  const res = verifyBioNotifierSignature({
    rawBody,
    timestamp: String(now),
    signature,
    secret,
    nowSeconds: now,
  });
  assert.equal(res.valid, true);
});

test("verifyBioNotifierSignature rejects tampered body, stale timestamp, and missing headers", () => {
  const secret = "test_secret_key_with_at_least_32_characters_1234";
  const now = Math.floor(Date.now() / 1000);
  const rawBody = JSON.stringify({ event: "punch.created", batch_id: "b-2", punches: [] });
  const signature = crypto
    .createHmac("sha256", secret)
    .update(`${now}.${rawBody}`)
    .digest("hex");

  assert.equal(
    verifyBioNotifierSignature({ rawBody: rawBody + " ", timestamp: String(now), signature, secret, nowSeconds: now }).reason,
    "invalid_signature"
  );
  assert.equal(
    verifyBioNotifierSignature({ rawBody, timestamp: String(now - 301), signature, secret, nowSeconds: now }).reason,
    "stale_timestamp"
  );
  assert.equal(
    verifyBioNotifierSignature({ rawBody, timestamp: null, signature, secret, nowSeconds: now }).reason,
    "missing_headers"
  );
});

test("decodePunchDirection maps ADMS/Frappe codes accurately", () => {
  assert.equal(decodePunchDirection(0), "IN");
  assert.equal(decodePunchDirection(3), "IN");
  assert.equal(decodePunchDirection(4), "IN");
  assert.equal(decodePunchDirection(1), "OUT");
  assert.equal(decodePunchDirection(2), "OUT");
  assert.equal(decodePunchDirection(5), "OUT");
});

test("terminal expiry uses the selected time zone, including midnight and daylight saving", () => {
  assert.equal(formatTerminalExpiry("2026-12-29T18:30:00Z", "Asia/Kolkata"), "2026-12-30T00:00:00");
  assert.equal(formatTerminalExpiry("2026-07-01T21:00:00Z", "America/New_York"), "2026-07-01T17:00:00");
  assert.equal(formatTerminalExpiry("2026-12-01T21:00:00Z", "America/New_York"), "2026-12-01T16:00:00");
  assert.equal(formatTerminalExpiry("2026-12-29T18:30:00Z", "Invalid/Zone"), null);
  assert.equal(formatTerminalExpiry("invalid", "UTC"), null);
});

test("dedicated readers override ambiguous punch codes and unconfigured readers stay out of occupancy", () => {
  const resolve = createPunchDirectionResolver({ allowedIds: "30", entryIds: " 12 ", exitIds: "13, 14" });
  assert.equal(resolve("12", 255), "IN");
  assert.equal(resolve("13", 0), "OUT");
  assert.equal(resolve("14", 255), "OUT");
  assert.equal(resolve("30", 1), "OUT");
  assert.equal(resolve("30", 255), null);
  assert.equal(resolve("31", 0), null);
  assert.throws(() => createPunchDirectionResolver({ entryIds: "12", exitIds: "12" }), /either entry or exit/);
  assert.throws(() => createPunchDirectionResolver({}), /Configure the venue/);
});

test("buildIdempotencyKey satisfies BioNotifier length and charset rules", () => {
  const key = buildIdempotencyKey("block_user!", "bk-101-pin-01042");
  assert.ok(key.length >= 16 && key.length <= 100, `Unexpected length: ${key.length}`);
  assert.match(key, /^[a-zA-Z0-9_-]+$/);
});

test("list-utils enforce bio-lite safety bounds and escaping", () => {
  assert.equal(LIST_PAGE_SIZE, 20);
  assert.equal(MAX_LIST_LIMIT, 100);
  assert.equal(MAX_SEARCH_LEN, 100);

  assert.equal(sanitizeSearch("  " + "a".repeat(150)).length, 100);
  assert.equal(escapeLikePattern("50%_off\\now"), "50\\%\\_off\\\\now");
  assert.equal(clampPageSize(500), 100);
  assert.equal(clampPageSize(0), 20);
  assert.equal(allowListValue("active", ["all", "active"], "all"), "active");
  assert.equal(allowListValue("sql_inject", ["all", "active"], "all"), "all");

  const items = Array.from({ length: 25 }, (_, i) => i + 1);
  const p1 = paginateSlice(items, 1, 20);
  assert.equal(p1.rows.length, 20);
  assert.equal(p1.hasNext, true);
  assert.equal(p1.hasPrev, false);

  const p2 = paginateSlice(items, 2, 20);
  assert.equal(p2.rows.length, 5);
  assert.equal(p2.hasNext, false);
  assert.equal(p2.hasPrev, true);
});
