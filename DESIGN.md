# BioNotifier Space — Design System & UI Guide

BioNotifier Space is a **mobile-first, high-contrast operational interface** built with **Mantine** (`@mantine/core`, `@mantine/hooks`, `@mantine/notifications`) for owners standing at a gym or study-hall desk on a phone and members scanning a QR or biometric pass at an eSSL flap barrier.

---

## 1. Design Principles

1. **Phone-first legibility:** Owners check live occupancy and tap **Approve** one-handed in bright or dim lobbies. Favor generous tap targets (`min-h-11` / 44px), clear hierarchy, and scannable cards over dense tables.
2. **High-contrast, calm neutrality:** Light surfaces default to crisp off-white with deep charcoal text; dark mode uses true dark neutrals with crisp borders. Color is reserved for **status and primary action**, never decoration.
3. **Zero layout shift:** Live occupancy ratios (`18 / 40`), countdown timers, and payment amounts always use `tabular-nums` so numbers tick without shifting adjacent buttons.
4. **Restrained, physical motion:** Fast, interruptible transitions under `300ms` (drawers/sheets up to `400ms`, Sonner-style toasts `400ms ease`). Keep QR codes completely still for reliable optical scanning.

---

## 2. UI Library & Color Tokens (Mantine)

Use **Mantine** as the primary UI library across `/book`, `/app/*`, and `/owner/*`:
- **Core:** `@mantine/core`, `@mantine/hooks` (`AppShell`, `Button`, `Card`, `Badge`, `Drawer`, `Modal`, `Switch`, `SegmentedControl`, `TextInput`, `NumberInput`, `Stack`, `Group`, `SimpleGrid`).
- **Feedback:** `@mantine/notifications` for interruptible approval/punch/revoke toasts.
- **Icons:** `@tabler/icons-react` (consistent stroke weight with Mantine).
- **Theme:** Configure a shared `createTheme(...)` in `lib/theme.ts` mapping `fontFamily: 'var(--font-geist-sans)'`, `fontFamilyMonospace: 'var(--font-geist-mono)'`, crisp radius defaults (`md`), and dark/light `ColorSchemeScript` support matching `app/globals.css`.
- **Tailwind coexistence:** When using Tailwind CSS v4 alongside Mantine, import `@mantine/core/styles.layer.css` and declare `@layer theme, base, mantine, components, utilities;` so utility classes never lose specificity fights.

Base surface tokens match `app/globals.css`:

| Token / Role | Light | Dark | Usage |
| --- | --- | --- | --- |
| `--background` | `#ffffff` | `#0a0a0a` | Primary page background |
| Subtle surface | `#f4f4f5` (zinc-100) | `#18181b` (zinc-900) | Cards, pills, input backgrounds |
| `--foreground` | `#171717` | `#ededed` | Primary headings & body text |
| Muted text | `#52525b` (zinc-600) | `#a1a1aa` (zinc-400) | Subtitles, metadata, timestamps |
| Hairline border | `rgba(0,0,0,0.08)` | `rgba(255,255,255,0.14)` | Card dividers, input outlines |
| Quiet / Synced / Paid | Emerald-600 / Emerald-50 | Emerald-400 / Emerald-950 | `Quiet` crowd, `Synced to Main Flap Barrier`, `Paid` |
| Moderate / Pending / Expiring | Amber-600 / Amber-50 | Amber-400 / Amber-950 | `Moderate` crowd, `Pending` approval/sync, renewals due |
| Busy / Expired / Failed | Rose-600 / Rose-50 | Rose-400 / Rose-950 | `Busy` / full capacity, `Expired`, device sync failure |

> **Accessibility:** Always pair status color with a clear text label or icon (e.g., `Synced`, `Pending`, `Quiet`) so meaning never relies on color alone. Maintain `>= 4.5:1` contrast for body text and labels.

---

## 3. Typography

- **Primary Sans:** `Geist` (`--font-geist-sans`) via `next/font/google`.
- **Monospace:** `Geist Mono` (`--font-geist-mono`) for eSSL user IDs (`bionotifier_uid`), QR tokens, and payment refs.
- **Numeric rule:** Apply `font-variant-numeric: tabular-nums` (`.bn-tabular`) to:
  - Live occupancy ratio (`18 / 40 inside now`)
  - Peak Hours axis values & counts
  - Membership expiry countdowns
  - Pricing, revenue totals, and payment ledgers

### Scale

| Role | Size / Line height | Weight |
| --- | --- | --- |
| Live Occupancy hero figure | `28–36px` / `1.1` | `600–700`, tight tracking (`-0.02em`) |
| Page title | `24px` / `1.25` | `600`, tight tracking (`-0.02em`) |
| Section heading / Card title | `16–18px` / `1.35` | `600` |
| Body / list row | `14–15px` / `1.5` | `400–500` |
| Caption / status badge | `12px` / `1.2` | `500–600` |

---

## 4. Layout & Navigation Shell

- **Mobile (`< 768px`):**
  - Single-column card stack with `16px` horizontal padding (`px-4`).
  - **Sticky bottom tab bar** with 4 concise tabs and `env(safe-area-inset-bottom)` padding.
  - Minimum `44px × 44px` tap targets on all actions and tab items.
- **Desktop (`>= 768px`):**
  - Collapsible **left rail** (`240px` expanded) transitioning smoothly with `transform` (never animating `width`).
  - Content area capped at a readable measure (`max-w-5xl` for owner command center, `max-w-lg` centered for `/book` and `/app/pass`).
- **Floating Demo Bar (`NEXT_PUBLIC_DEMO_MODE=true` only):**
  - Sleek bottom-right pill anchored above the mobile bottom tab bar.
  - Three controls: **Switch View** (`Owner ↔ Client ↔ Public Booking`), **Simulate Punch IN / OUT**, **Reset Demo**.
  - Scales from `transform-origin: bottom right` (never center, never `scale(0)`).

---

## 5. Core Surfaces

### Public Booking (`/book`)
- 30-second mobile flow: **1. Pick slot/plan → 2. Name, phone & selfie/QR choice → 3. Pay or submit**.
- High-contrast primary CTA pinned cleanly at bottom of the step card.
- Selfie preview renders inside a fixed aspect container (`aspect-square` or `aspect-[4/5]`) to prevent layout shift on upload.

### Client Instance (`/app/*`)
- **`/app`:** Prominent **Live Occupancy** pill (`"18 / 40 inside now — Quiet"`), active membership countdown, and **Renewal Reminder** banner when `valid_until <= 5 days`.
- **`/app/pass`:** Crisp, high-contrast QR code on a pure white card (even in dark mode, for reliable scanner contrast) + **Biometric Sync Status** badge (`Synced to Main Flap Barrier` / `Pending` / `Failed`).
- **`/app/bookings` & `/app/payments`:** Scannable row cards with status badge and 1-tap **Renew** button.

### Owner Instance (`/owner/*`)
- **`/owner` Command Center:**
  - **Live Users Inside** (Realtime updates on `access_logs`).
  - **Peak Hours** compact hourly bar chart (`scaleY` bars, `transform-origin: bottom`).
  - **Pending Approvals** with 1-tap **Approve** (triggers eSSL enrollment).
  - **Renewals Due Soon** (next 7 days) with 1-tap WhatsApp/SMS link.
- **`/owner/slots`:** Capacity, pricing, start/end time, and **Auto-Approve** toggle.
- **`/owner/bookings` & `/owner/memberships`:** Status filter chips (`Pending`, `Active`, `Expiring Soon`, `Expired`) + manual revoke.
- **`/owner/payments`:** Revenue summary + manual **Mark Paid & Enroll** fallback for cash/UPI.

---

## 6. Motion & Accessibility Contract

Detailed implementation plans live in [plans/](plans/). Key invariants:

```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
```

- **Press feedback:** `.bn-pressable` scales to `0.97` on `:active` (`160ms var(--ease-out)`).
- **Tab switches:** Instant — no sliding page transitions on 100+ daily switches.
- **Drawers / bottom sheets:** `@starting-style` + CSS transitions (`400ms var(--ease-drawer)`), velocity-based dismissal (`Math.abs(distanceY) / elapsedMs > 0.11`).
- **Peak Hours bars:** Animate `transform: scaleY(...)` only with `transform-origin: bottom` (`250ms var(--ease-out)`).
- **Toasts:** Sonner-style transitions (`400ms ease`, never `@keyframes`).
- **Hover motion:** Always wrap in `@media (hover: hover) and (pointer: fine)`.
- **Reduced motion:** Under `@media (prefers-reduced-motion: reduce)`, drop movement (`transform`, `blur`) while preserving opacity/color feedback.
- **Never use:** `ease-in` on UI, `transition: all`, or `scale(0)`.
