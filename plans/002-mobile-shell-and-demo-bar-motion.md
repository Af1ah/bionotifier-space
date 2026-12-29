# 002 — Define mobile shell, drawers, and Floating Demo Bar motion

- **Status**: TODO
- **Commit**: uninitialized (no git repo)
- **Severity**: HIGH
- **Category**: Purpose & frequency / Physicality & origin / Interruptibility
- **Estimated scope**: Future shell components (`src/components/AppShell.tsx`, `src/components/DemoBar.tsx`, `src/components/Drawer.tsx`), CSS rules in `app/globals.css`

## Problem

BioNotifier Space's blueprint calls for three high-traffic navigation and control surfaces used on phones at a gym/study-hall desk:
1. A **sticky bottom tab bar** on mobile (`/app`, `/app/pass`, `/app/bookings`, `/app/payments` and `/owner`, `/owner/slots`, `/owner/bookings`, `/owner/payments`) and a **collapsible left rail** on desktop.
2. **Drawers / bottom sheets** for Pending Approvals, Slot editing, and Manual "Mark Paid & Enroll" actions.
3. A **Floating Demo Bar** (`NEXT_PUBLIC_DEMO_MODE=true`) in the bottom-right with `Switch View` (`Owner Dash ↔ Client Dash ↔ Public Booking`), `Simulate Punch IN / OUT`, and `Reset Demo`.

Without an explicit motion spec, executors typically add:
- Decorative tab-bar transitions that lag on 100+ daily switches.
- Animated `width`/`padding` on the desktop left rail (layout thrashing).
- `@keyframes` open/close animations on the Demo Bar or drawers (restart from zero when spammed).
- Hard-stop drags without velocity-based dismissal.

> Note: These components do not exist yet at commit baseline (`app/` only has the `create-next-app` starter). Execute this plan as each component is created, depending on Plan 001.

## Target

1. **Bottom tab bar (100+ switches/day — minimal/instant)**:
   - Route/tab content swaps instantly. **No page-slide animation on tab switches.**
   - Active tab icon/label uses color transition only (`transition: color 120ms ease`) + press feedback (`transform: scale(0.97)` on `:active`, `160ms var(--ease-out)`).
2. **Collapsible desktop left rail (compositor-only)**:
   - Do **not** animate `width` or `padding`. Keep the rail at a fixed width or translate an overlay drawer via `transform: translateX(-100%)` → `transform: translateX(0)` with `transition: transform 250ms var(--ease-out)`.
3. **Drawers / bottom sheets (occasional, interruptible)**:
   - Entrance/exit via CSS transitions + `@starting-style` (no `@keyframes` so closing mid-open retargets cleanly):
   ```css
   .bn-sheet {
     transform: translateY(0);
     opacity: 1;
     transition:
       transform var(--duration-drawer) var(--ease-drawer),
       opacity 200ms var(--ease-out);
   }

   @starting-style {
     .bn-sheet {
       transform: translateY(100%);
       opacity: 0;
     }
   }

   .bn-sheet[data-closing="true"] {
     transform: translateY(100%);
     opacity: 0;
   }
   ```
   - Drag-to-dismiss sheets use **velocity-based dismissal**: dismiss when `Math.abs(distanceY) / elapsedMs > 0.11` OR when dragged past 40% of sheet height. Apply rising friction above the top edge instead of a hard stop.
   - Backdrop fades cleanly with `opacity` over `200ms var(--ease-out)`.
   - Modals (centered dialogs) are exempt from trigger-origin scaling; keep `transform-origin: center` with `scale(0.95)` + `opacity: 0` → `scale(1)` + `opacity: 1` over `200ms var(--ease-out)` — **never `scale(0)`**.
4. **Floating Demo Bar (bottom-right pill, trigger-anchored)**:
   - Anchored with `transform-origin: bottom right`.
   - Expands/collapses its 3-button menu using transitions (`transform: scale(0.95) translateY(6px)` + `opacity: 0` → `scale(1) translateY(0)` + `opacity: 1`) over `180ms var(--ease-out)` — never `scale(0)` and never `@keyframes`.
   - `Simulate Punch IN / OUT` button uses `.bn-pressable` (`scale(0.97)` on `:active`, `160ms var(--ease-out)`). Pressing it repeatedly fires punches immediately without locking or waiting for an animation to finish.
   - `prefers-reduced-motion: reduce`: drop `translateY` / `scale` movement and keep `opacity` fade (`200ms ease`).

## Repo conventions to follow

- Depends on Plan 001 tokens in `app/globals.css` (`--ease-out`, `--ease-drawer`, `--duration-drawer`, `--duration-press`, `.bn-pressable`).
- All classes prefixed with `bn-`.
- Respect `NEXT_PUBLIC_DEMO_MODE=true` — only mount the Floating Demo Bar when Demo Mode is active.

## Steps

1. Add the `.bn-sheet`, `.bn-popover-bottom-right` (`transform-origin: bottom right`), and `.bn-backdrop` transition rules to `app/globals.css` using Plan 001 tokens.
2. When building the mobile bottom tab bar (`src/components/AppShell.tsx`), omit route slide transitions and apply `bn-pressable` + `transition-colors duration-120 ease` only.
3. When building drawers/sheets for Owner approvals and slot editing, implement drag-to-dismiss with `Math.abs(distanceY) / elapsedMs > 0.11` velocity threshold and `@starting-style` open transitions (retaining `opacity`-only fade under `prefers-reduced-motion: reduce`).
4. When building the Floating Demo Bar (`src/components/DemoBar.tsx`), anchor its menu with `transform-origin: bottom right` and ensure rapid clicks on `Simulate Punch IN / OUT` never block or restart animations from zero.

## Boundaries

- Do NOT animate `width`, `height`, `top`, `left`, `margin`, or `padding` on the rail, sheet, or Demo Bar.
- Do NOT use `transition: all`.
- Do NOT add keyboard-shortcut open/close animations (command palettes / rapid switches stay instant).
- Do NOT use `@keyframes` on the Demo Bar menu or bottom sheets.
- Do NOT modify API routes, Supabase RLS, or BioNotifier eSSL adapter logic.

## Verification

- **Mechanical**: `npm run lint` and `npm run build` exit 0. No `transition: all`, `scale(0)`, or `ease-in` in shell/sheet/demo-bar files.
- **Feel check**:
  - Rapidly switch between bottom tabs on a mobile viewport (390×844): switches feel instant with zero sluggish slide.
  - Open an approval drawer and immediately swipe down / tap close halfway through opening: it reverses smoothly from its current position instead of jumping or restarting from zero.
  - Flick a sheet down quickly by ~35px in under 250ms (`> 0.11 px/ms`): it dismisses cleanly without requiring a full-height drag.
  - Spam-click `Simulate Punch IN / OUT` inside the Floating Demo Bar: every click registers immediately with crisp `scale(0.97)` feedback.
  - Verify the Demo Bar popover scales from `bottom right`, never from center.
  - In DevTools Rendering panel, enable `prefers-reduced-motion: reduce`: sheets and Demo Bar menu crossfade cleanly via opacity with no sliding movement.
- **Done when**: All four surfaces use the exact curves, origins, interruptible transitions, and reduced-motion behavior above.
