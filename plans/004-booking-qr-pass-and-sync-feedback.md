# 004 — Choreograph booking flow, QR pass sync badge, and toasts

- **Status**: TODO
- **Commit**: uninitialized (no git repo)
- **Severity**: LOW
- **Category**: Missed opportunities / Cohesion & tokens
- **Estimated scope**: Future `/book`, `/app/pass`, and toast components (`src/app/(public)/book/*`, `src/app/(client)/app/pass/*`, `src/components/SyncStatusBadge.tsx`, `src/components/ToastHost.tsx`)

## Problem

Three user-facing moments in the BioNotifier Space loop ("Book → Pay/Approve → Biometric/QR Enroll → Live Occupancy") benefit from restrained, purposeful motion so they feel cohesive and trustworthy:
1. **`/book` step transitions** (Pick slot → Info/Selfie upload → Pay/Submit for approval): raw conditional renders teleport abruptly.
2. **`/app/pass` Biometric Sync Status badge** (`Pending` → `Synced to Main Flap Barrier`): this is a rare, high-signal moment confirming eSSL device enrollment — currently no celebratory/confirmation state change is specified.
3. **Approval / Punch / Revoke toasts**: if built with `@keyframes`, stacked toasts jump and restart when an owner approves 3 bookings rapidly.

> Note: These routes/components do not exist yet at commit baseline. Execute this plan after Plans 001–003 as the flows are built.

## Target

1. **`/book` step crossfade (blur-masked, subtle transform, < 250ms)**:
   - Each step enters with `opacity: 0` + `transform: translateY(6px)` + `filter: blur(2px)` → `opacity: 1` + `transform: translateY(0)` + `filter: blur(0)` over `200ms var(--ease-out)`.
   - Keep `filter: blur()` strictly at `2px` (well below the `20px` performance ceiling, avoiding Safari jank).
   - Never use `scale(0)` on the uploaded selfie preview or confirmation card — enter from `scale(0.96)` + `opacity: 0`.
2. **`/app/pass` Biometric Sync Status badge (rare delight moment)**:
   - When `device_sync_status` transitions from `pending` to `synced`, crossfade the status pill color (`transition: background-color 200ms ease, color 200ms ease`) and settle the checkmark icon from `scale(0.9)` + `opacity: 0` → `scale(1)` + `opacity: 1` over `220ms var(--ease-out)`.
   - Keep it crisp and trustworthy (no multi-second confetti, no bouncy loop).
   - Under `prefers-reduced-motion: reduce`, drop the icon scale/translate and keep the opacity + color transition (`200ms ease`).
3. **Card grid entrances on `/book` slot selection (optional stagger)**:
   - One entrance per container, subtle `30–60ms` stagger between slot cards (`transition` or `@starting-style`), never blocking taps on any card.
4. **Toast notifications (Sonner-style)**:
   - Use **transitions** (not `@keyframes`) with `400ms ease` (the documented exception for Sonner-style toasts), entering from `translateY(12px)` + `opacity: 0` → `translateY(0)` + `opacity: 1`.
   - Rapid owner approvals stack smoothly without restarting existing toasts' animations.

## Repo conventions to follow

- Depends on Plan 001 tokens (`--ease-out`, `--duration-toast: 400ms`, `@keyframes bn-fade` for reduced-motion fallback).
- For toast notifications, prefer `sonner` if installed later; otherwise implement transitions directly (no `@keyframes`).
- Keep eSSL device sync state naming aligned with the blueprint (`device_sync_status`: `pending` | `synced` | `failed`).

## Steps

1. Add `.bn-step-enter` (`200ms var(--ease-out)`, `translateY(6px)`, `filter: blur(2px)`) and reduced-motion override (`opacity` fade only, `filter: none`, `transform: none`) to `app/globals.css`.
2. Add `.bn-badge-icon-enter` (`scale(0.9)` + `opacity: 0` → `scale(1)` + `opacity: 1`, `220ms var(--ease-out)`) for the `/app/pass` `Synced to Main Flap Barrier` checkmark.
3. Add a subtle `30–60ms` stagger (capped at 4 cards max so the last card is never slow) on initial `/book` slot cards without disabling `pointer-events`.
4. Ensure approval/revoke/demo-punch toasts use interruptible CSS transitions (`400ms ease`) with `translateY(12px)` + `opacity: 0` entry.

## Boundaries

- Do NOT exceed `20px` blur — use `filter: blur(2px)` only.
- Do NOT use `scale(0)` on checkmarks, QR codes, or selfie previews.
- Do NOT block user clicks during stagger or step transitions (`pointer-events` stays active).
- Do NOT add looping animations to the `Synced` badge or QR code card (QR codes must stay crisp and still for optical scanning at flap barriers).

## Verification

- **Mechanical**: `npm run lint` and `npm run build` exit 0. Zero `scale(0)` or `blur(>2px)` values.
- **Feel check**:
  - Step forward/back in `/book`: text crossfades cleanly without harsh double-exposure or layout jump; slot cards are clickable immediately during entrance.
  - Flip a booking's `device_sync_status` from `pending` to `synced` in Demo Mode: the badge color and checkmark settle crisply in ~220ms with no bounce.
  - Trigger 3 approvals in rapid succession: toasts stack cleanly without restarting earlier toasts from zero.
  - DevTools at **10%** playback speed: confirm no `scale(0)` pop-in on the checkmark or selfie preview.
  - Toggle `prefers-reduced-motion: reduce`: step transitions, badge icon, and toasts retain opacity/color feedback with zero blur or movement.
- **Done when**: `/book` steps, `/app/pass` sync confirmation, and approval toasts match the exact durations, curves, blur limit, and reduced-motion rules above.
