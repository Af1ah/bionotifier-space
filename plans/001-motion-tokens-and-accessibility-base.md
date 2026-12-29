# 001 — Establish motion tokens, press feedback, and reduced-motion baseline

- **Status**: TODO
- **Commit**: uninitialized (no git repo)
- **Severity**: HIGH
- **Category**: Cohesion & tokens / Accessibility
- **Estimated scope**: 2 files (`app/globals.css`, `app/page.tsx`), ~55 lines

## Problem

`app/globals.css` currently defines only color and font tokens, with no easing curves, duration tokens, press feedback rules, hover-capability guards, or `prefers-reduced-motion` handling. As BioNotifier Space adds `/book`, `/app/*`, `/owner/*`, and the Floating Demo Bar, ad-hoc Tailwind transitions and raw CSS curves will drift in feel, leak false `:hover` states onto phones, and omit reduced-motion fallbacks.

```css
/* app/globals.css:1-26 — current */
@import "tailwindcss";

:root {
  --background: #ffffff;
  --foreground: #171717;
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --font-sans: var(--font-geist-sans);
  --font-mono: var(--font-geist-mono);
}

@media (prefers-color-scheme: dark) {
  :root {
    --background: #0a0a0a;
    --foreground: #ededed;
  }
}

body {
  background: var(--background);
  color: var(--foreground);
  font-family: Arial, Helvetica, sans-serif;
}
```

In addition, the two interactive links in `app/page.tsx:41-58` have color transitions only and no tactile press feedback or touch-safe hover gating:

```tsx
/* app/page.tsx:41-45 — current */
          <a
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-foreground px-5 text-background transition-colors hover:bg-[#383838] dark:hover:bg-[#ccc] md:w-[158px]"
```

## Target

Shared CSS custom properties for curves and durations in `app/globals.css`, matched to Tailwind v4's `@theme inline` block, plus a crisp `.pressable` utility, a touch-safe hover pattern, and a reduced-motion rule that removes movement while keeping opacity/color feedback.

```css
/* target additions in app/globals.css */
:root {
  /* Motion curves */
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);        /* strong ease-out for UI entrances/exits */
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);    /* strong ease-in-out for on-screen movement */
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);     /* iOS-like drawer/sheet curve */

  /* UI duration scale (strictly under 300ms for non-modal UI) */
  --duration-press: 160ms;
  --duration-popover: 160ms;
  --duration-dropdown: 200ms;
  --duration-modal: 320ms;
  --duration-drawer: 400ms;
  --duration-toast: 400ms;
}

@keyframes bn-fade {
  from {
    opacity: 0;
  }
}

/* Reusable tactile press feedback for buttons, approve actions, and demo pills */
.bn-pressable {
  transition:
    transform var(--duration-press) var(--ease-out),
    background-color var(--duration-press) ease,
    border-color var(--duration-press) ease,
    color var(--duration-press) ease;
}

.bn-pressable:active {
  transform: scale(0.97);
}

/* Only apply hover motion on fine-pointer devices (prevents sticky hover on phones) */
@media (hover: hover) and (pointer: fine) {
  .bn-hover-lift:hover {
    transform: translateY(-1px);
  }
}

/* Reduced motion: drop movement, preserve comprehension via opacity/color */
@media (prefers-reduced-motion: reduce) {
  .bn-pressable:active,
  .bn-hover-lift:hover {
    transform: none;
  }

  .bn-motion-enter {
    animation: bn-fade 0.2s ease;
    transform: none;
  }
}
```

Rules for all future BioNotifier Space components:
- Entering or exiting → `var(--ease-out)`. Never `ease-in` on UI.
- Moving / morphing on screen → `var(--ease-in-out)`.
- Hover / color change → `ease`.
- Constant progress / marquee → `linear`.
- Never use `transition: all` — list explicit properties (`transform`, `opacity`, `background-color`, `border-color`, `color`).
- Never animate from `scale(0)` — start from `scale(0.9)`–`scale(0.97)` + `opacity: 0`.
- Keep UI animations under `300ms`; modals/drawers up to `500ms` (`--duration-drawer: 400ms`); Sonner-style toasts use `400ms ease`.

## Repo conventions to follow

- This is Tailwind CSS v4 (`@import "tailwindcss";` and `@theme inline` in `app/globals.css:1-13`) — there is no `tailwind.config.*` file. Put all shared tokens directly in `app/globals.css`.
- Keep custom class names prefixed with `bn-` (BioNotifier) so they never collide with Tailwind utilities.
- Do **not** install a motion library just for press feedback, popovers, or drawers; CSS transitions and `@starting-style` cover them cleanly.

## Steps

1. In `app/globals.css`, add the `--ease-*` and `--duration-*` custom properties inside the existing `:root` block right below `--foreground: #171717;`.
2. In `app/globals.css`, add `@keyframes bn-fade`, `.bn-pressable`, the `@media (hover: hover) and (pointer: fine)` rule for `.bn-hover-lift`, and the `@media (prefers-reduced-motion: reduce)` block at the bottom of the file.
3. In `app/page.tsx:41-58`, replace `transition-colors` on the two starter links with `bn-pressable` so the starter page itself demonstrates the convention (remove or replace once `/book`, `/app`, `/owner` routes exist).

## Boundaries

- Do NOT modify `next.config.ts`, `tsconfig.json`, or `package.json`.
- Do NOT add new dependencies.
- Do NOT remove the existing `@theme inline` or `@media (prefers-color-scheme: dark)` blocks in `app/globals.css`.
- Do NOT use `prefers-reduced-motion` to disable all opacity/color transitions (`transition: none !important` is forbidden — it nukes comprehension feedback).

## Verification

- **Mechanical**: Run `npm run lint` and `npm run build` from the repository root; both must exit 0 with zero errors.
- **Feel check**:
  - Click and hold the primary button in `app/page.tsx`; confirm it scales subtly to `0.97` over `160ms` and releases cleanly without sluggishness.
  - On a touch viewport (DevTools Device Toolbar → Touch), tap the button and confirm no sticky hover transform or background remains after release.
  - In DevTools, set Animations playback speed to **10%** and confirm the press transform starts fast and settles smoothly (ease-out, not ease-in).
  - Toggle `prefers-reduced-motion: reduce` in DevTools Rendering panel and confirm `.bn-pressable:active` drops `transform: scale(0.97)` while color feedback remains.
- **Done when**: All motion tokens live in `app/globals.css`, zero `ease-in` or `transition: all` declarations exist, and `prefers-reduced-motion` preserves opacity/color feedback while dropping movement.
