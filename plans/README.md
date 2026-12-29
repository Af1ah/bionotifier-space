# BioNotifier Space — Animation Architecture & Plans

This directory follows the `/improve-animations` workflow strictly (source code was **not** modified).

## Baseline Recon

- **Repository state**: Fresh `create-next-app` scaffold (`uninitialized` — no git repo yet).
- **Stack**: Next.js `16.5.3` (App Router), React `19.3.1`, Tailwind CSS `4.3.3` (`@tailwindcss/turbopack`), TypeScript `^5`.
- **Motion libraries installed**: None (CSS transitions + `@starting-style` recommended).
- **Current animated surface**:
  - `app/globals.css:1-26` — color/font tokens only; no easing tokens, duration scale, hover gating, or `prefers-reduced-motion` rules.
  - `app/page.tsx:41-58` — two starter `<a>` buttons using `transition-colors` only.
- **Product personality**: Crisp, high-contrast mobile-first operational dashboard for BioNotifier Space (gym / study-space owners checking occupancy at a desk on a phone, clients scanning QR passes at eSSL flap barriers). Fast and restrained — no playful bounce on operational controls.

## Plans

| # | Title | Severity | Status | Depends on |
| --- | --- | --- | --- | --- |
| [001](001-motion-tokens-and-accessibility-base.md) | Establish motion tokens, press feedback, and reduced-motion baseline | HIGH | TODO | — |
| [002](002-mobile-shell-and-demo-bar-motion.md) | Define mobile shell, drawers, and Floating Demo Bar motion | HIGH | TODO | 001 |
| [003](003-live-occupancy-and-peak-hours-motion.md) | Design GPU-composited Live Occupancy and Peak Hours motion | MEDIUM | TODO | 001 |
| [004](004-booking-qr-pass-and-sync-feedback.md) | Choreograph booking flow, QR pass sync badge, and toasts | LOW | TODO | 001, 002 |

## Recommended Execution Order

1. **001** first — sets shared `--ease-*` and `--duration-*` tokens, `.bn-pressable`, touch-safe hover gating, and `prefers-reduced-motion` fallback in `app/globals.css`.
2. **002** next — governs the mobile bottom tab bar, desktop rail, approval drawers/sheets, and the Floating Demo Bar as the shell is scaffolded.
3. **003** in parallel with or right after **002** — governs the **Live Occupancy** pill and **Peak Hours** bar chart driven by eSSL `IN`/`OUT` webhook punches.
4. **004** last — polishes `/book` step transitions, `/app/pass` biometric sync confirmation (`Pending` → `Synced to Main Flap Barrier`), and interruptible approval/punch toasts.

## Missed Opportunities (Proactive Specs)

1. **Tactile press feedback** on primary actions (Approve, Mark Paid, Simulate Punch IN/OUT) via `.bn-pressable` (`scale(0.97)`, `160ms var(--ease-out)`).
2. **Interruptible velocity-driven sheets** for mobile approval/slot drawers (`--ease-drawer`, dismiss threshold `Math.abs(distanceY) / elapsedMs > 0.11`).
3. **Layout-shift-free live counts** (`tabular-nums`) paired with GPU-only `scaleY` bars for rapid eSSL `IN`/`OUT` punch updates.
4. **High-signal enrollment confirmation** on `/app/pass` when `device_sync_status` flips to `synced` (`scale(0.9)` + `opacity: 0` → `1`, keeping QR codes crisp and still for scanning).
