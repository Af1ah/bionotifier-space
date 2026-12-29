# 003 — Design GPU-composited Live Occupancy and Peak Hours motion

- **Status**: TODO
- **Commit**: uninitialized (no git repo)
- **Severity**: MEDIUM
- **Category**: Performance / Physicality & origin / Interruptibility
- **Estimated scope**: Future occupancy & chart components (`src/components/LiveOccupancyPill.tsx`, `src/components/PeakHoursChart.tsx`), CSS rules in `app/globals.css`

## Problem

Two core surfaces react directly to real-time BioNotifier eSSL `IN`/`OUT` webhook punches (via Supabase Realtime in production or the Demo Bar's `Simulate Punch IN / OUT` button in Demo Mode):
1. **Live Occupancy Pill** on `/app` and `/owner`: `"18 / 40 inside now — Quiet"`.
2. **Peak Hours** compact bar chart on `/owner`: hourly `IN` punch aggregation.

Common implementation bugs that cause jank or layout shift on mobile:
- Animating bar `height` (triggers layout + paint + composite every frame).
- Changing occupancy counts without `tabular-nums` (the pill width jumps every time `1` changes to `8` or `9` to `10`).
- Using `@keyframes` pulse loops continuously on the status dot when the data hasn't changed, or restarting animations from zero during rapid simulated punches.

> Note: These components do not exist yet at commit baseline. Execute this plan as `/app` and `/owner` are implemented, depending on Plan 001.

## Target

1. **Live Occupancy count stability (zero layout shift)**:
   - Apply `font-variant-numeric: tabular-nums;` to the occupancy ratio (`18 / 40`), countdown timers, and revenue/price readouts.
   - When the count changes from an eSSL `IN`/`OUT` punch, run a brief interruptible transition on the count container (`transform: translateY(-2px)` → `0` is avoided under reduced motion; prefer crisp opacity dip or subtle color flash via `transition: color 200ms ease, opacity 160ms var(--ease-out)`).
   - Keep the status label badge (`Quiet` / `Moderate` / `Busy`) inside a consistent container so label length swaps don't jump sibling buttons.
2. **Peak Hours bar chart (compositor-only, interruptible)**:
   - Render each hourly bar at `height: 100%` inside its fixed-height chart slot and animate **only `transform: scaleY(var(--ratio))`** with `transform-origin: bottom`:
   ```css
   .bn-bar {
     height: 100%;
     transform-origin: bottom;
     transform: scaleY(var(--bn-bar-ratio, 0.02));
     transition: transform 250ms var(--ease-out);
     will-change: transform;
   }

   @media (prefers-reduced-motion: reduce) {
     .bn-bar {
       transition: none;
     }
   }
   ```
   - Never animate CSS `height`, `top`, or `margin-top`.
   - Never drive child transforms via a CSS variable on the **parent** chart wrapper (set `--bn-bar-ratio` directly on each bar element so only that bar recalculates).
   - When a user clicks `Simulate Punch IN / OUT` 5 times rapidly, `transition: transform 250ms var(--ease-out)` retargets smoothly from the bar's current visual scale — zero restart, zero flicker.
   - Set a subtle minimum floor (`0.02`–`0.04`) for zero-punch hours if visually shown, rather than scaling from `0` and popping awkwardly.

## Repo conventions to follow

- Depends on Plan 001 tokens in `app/globals.css` (`--ease-out`).
- Use CSS transitions directly on each `.bn-bar` — no JS `requestAnimationFrame` loop and no chart library animation engine needed for a compact hourly bar chart.
- Keep all class names prefixed with `bn-`.

## Steps

1. Add `.bn-bar` and `.bn-tabular` (`font-variant-numeric: tabular-nums;`) to `app/globals.css`.
2. In `LiveOccupancyPill`, apply `bn-tabular` to the `inside / capacity` readout and keep transitions limited to `color`, `background-color`, and `opacity` (under `250ms`).
3. In `PeakHoursChart`, give every bar a fixed-height parent track, apply `bn-bar`, and pass each bar its own inline `style={{ '--bn-bar-ratio': ratio } as React.CSSProperties}` directly on the bar element (never on a shared parent).
4. Keep reduced-motion behavior explicit: bars snap immediately to their new ratio without vertical motion, while occupancy text/color updates remain readable.

## Boundaries

- Do NOT animate `height`, `width`, `top`, `bottom`, or `padding` on chart bars.
- Do NOT put `--bn-bar-ratio` on a shared parent container (triggers style recalc across all child bars).
- Do NOT use `requestAnimationFrame` loops for bar growth.
- Do NOT add heavy chart animation dependencies (no Recharts/GSAP bounce animations).

## Verification

- **Mechanical**: `npm run lint` and `npm run build` exit 0. Inspect `PeakHoursChart` styles to confirm `transform-origin: bottom` and `transform: scaleY(...)` are used instead of `height` transitions.
- **Feel check**:
  - In Demo Mode, click `Simulate Punch IN` 5 times quickly within 1 second:
    - The Peak Hours bar for the current hour grows smoothly and retargets mid-flight without resetting to 0.
    - The `"18 / 40"` pill never shifts horizontally as digits tick (`9` → `10` → `11`).
  - In DevTools Performance panel, record a rapid punch burst and verify zero layout/reflow bars occur on the chart elements (composite-only updates).
  - Toggle `prefers-reduced-motion: reduce`: bars update immediately to their target ratio without sliding vertically, while the occupancy status badge color still updates.
- **Done when**: Live occupancy ticks without horizontal layout shift and Peak Hours bars animate strictly via `scaleY` with per-element custom properties.
