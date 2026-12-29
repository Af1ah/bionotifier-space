---
name: bionotifier-api
description: Use when wiring, debugging, or extending BioNotifier eSSL/ADMS (and Matrix) device commands, signed punch webhooks, gateway rate limits, or subscription expiry blocking.
---

# BioNotifier API Skill (eSSL / ADMS First)

BioNotifier provides device connectivity, normalized punch events, signed webhooks, and queued device commands. Keep business profiles, memberships, payments, and attendance aggregates in **your own database** — serve dashboards from local state, not by polling BioNotifier.

## Key Constraints

- **Base URL & Auth:** `https://bionotifier.in/api/v1` with `Authorization: Bearer YOUR_API_KEY` (server-side only).
- **Rate Limits per Workspace Key:**
  - `60` ordinary reads / min
  - `15` writes or management reads / min
  - On HTTP `429`, wait for `Retry-After` seconds.
- **Command Queue (`POST /api/v1/devices/{id}/commands`):**
  - Requires `Idempotency-Key` (16–100 chars: letters, digits, `_`, `-`).
  - Returns HTTP `202` with `{ id, state: "queued" }` and a **15-minute delivery deadline**.
  - Poll `GET /api/v1/devices/{id}/commands/{commandId}/result` with bounded exponential backoff and **stop** on terminal states (`acknowledged`, `failed`, `expired`, `cancelled`, `outcome_unknown`).
- **ADMS Safe Block / Unblock Workflow:**
  1. Read daily periods (`query_access_periods`) and target user (`query_users` with `pin`).
  2. Both observations must be **< 5 minutes old** when dispatching `block_user`.
  3. `block_user` requires `{ pin, source_event, period_event }`.
  4. `unblock_user` requires `{ pin, source_event }` (fresh user snapshot).
  5. Preserve leading zeros in `pin` everywhere.
- **Signed Webhooks (`POST /api/webhooks/bionotifier`):**
  - Verify `X-BioNotifier-Signature` = lowercase hex `HMAC-SHA256(X-BioNotifier-Timestamp + "." + rawBody, secret)`.
  - Reject timestamps more than **5 minutes** from current time.
  - Deduplicate idempotently per `batch_id` and punch `id` / `(workspace, pin, at)`.
  - Return HTTP `2xx` with JSON `{ "accepted": true, "batch_id": "EXACT_INCOMING_BATCH_ID" }` (plain `2xx` without matching confirmation fails delivery!).
  - Do **not** create attendance rows on `webhook.test`.

See `references/webhooks.md` for exact sample JSON payloads and headers.

## Starter enrollment workflow

Use the [public OpenAPI specification](https://bionotifier.in/openapi.json). Create a device user through `POST /api/v1/users/bulk`, wait for the batch result, then upload the face image with `POST /api/v1/users/{pin}/photo`. A face punch from the configured terminal confirms enrollment. Use native user validity for membership expiry. Use the terminal or qualified BioNotifier operator workflow for native eSSL/ZKTeco expiry. Supported modern firmware can apply validity directly. Enable expiration on the terminal’s user profile only when the model and firmware require it, then verify enforcement on the device. Matrix COSEC exposes `set_user_validity` with `user_id` and `expires_on` (a device-local date). Scheduled blocking and unblocking are a fallback for devices without native expiry. Review existing BioNotifier timers before switching a user to native validity.
