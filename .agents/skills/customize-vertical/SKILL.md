---
name: customize-vertical
description: Use when adapting BioNotifier Space from IronCore Gym to another niche such as a 24/7 reading room, study hall, coworking hub, or badminton court.
---

# Customize Vertical Skill

Follow this checklist to adapt **BioNotifier Space** cleanly:

1. **Venue & Brand Copy:** Set `NEXT_PUBLIC_VENUE_NAME` for live deployments. For the demo, update `venueName` in `lib/demo/seed.ts` and metadata in `app/layout.tsx`. Keep the approved BioNotifier logo assets in `public/brand/` unchanged.
2. **Default Slots:** Edit `slots` in `lib/demo/seed.ts` (names, capacities, INR pricing, shift hours, `durationDays`, `autoApprove`).
3. **Occupancy Thresholds:** Adjust the `Quiet` / `Moderate` / `Busy` ratios inside `computeLiveOccupancy()` in `lib/demo/store.ts` (defaults: `<45%` Quiet, `45–74%` Moderate, `>=75%` Busy).
4. **Access Credential Labels:** eSSL / ADMS biometric (`biometric`) is active first; keep QR pass marked as pending until barrier QR verification is enabled.
5. **Reminder Templates:** Update the WhatsApp renewal message copy in `app/(owner)/owner/page.tsx`.
