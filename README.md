# Biometric Venue Booking

Book time at a gym, study space, or coworking venue. Members choose a slot, track their booking and payment, and view their access pass. Venue owners manage capacity, approve bookings, and see live occupancy as people enter and leave.

[Try the live demo](https://bionotifier-space.vercel.app)

## How it works

1. **Book a slot.** Choose a time, enter your details, and optionally upload a selfie for face enrollment.
2. **Confirm payment and activate access.** The owner can record a cash or UPI payment and approve the booking in one action. Paid bookings can also be approved automatically when the slot allows it.
3. **Enter and exit.** A compatible biometric reader can control a flap barrier after enrollment. Entry and exit events update the venue’s live occupancy.

| Venue | Example |
| --- | --- |
| Gym or fitness studio | Offer morning and evening sessions, cap capacity, and handle membership renewals. |
| Study space or reading room | Offer timed study passes and let members check occupancy before visiting. |
| Coworking space | Offer work sessions or day passes and give approved members time-limited access. |

## Device integration

BioNotifier connects the venue app to biometric readers and access-control devices. Venue owners can use one BioNotifier workspace to manage supported devices from multiple brands, including eSSL and ZKTeco over ADMS and Matrix COSEC. The app uses BioNotifier to queue device work and receive signed entry and exit events.

The included face enrollment flow targets compatible eSSL and ZKTeco ADMS devices. Owners can register Matrix COSEC terminals and set expiry for enrolled Matrix users from **Devices**. Flap barrier automation depends on the reader, controller, and venue wiring. QR barrier access is pending. [BioNotifier device and API documentation](https://bionotifier.in/docs)

## Use this project as a starter

Clone the app to build your own venue booking system. It includes member and owner dashboards, Supabase migrations, and the BioNotifier integration. The demo comes with a gym configuration you can adapt to another venue.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FAf1ah%2Fbionotifier-space&env=NEXT_PUBLIC_DEMO_MODE&envDefaults=%7B%22NEXT_PUBLIC_DEMO_MODE%22%3A%22true%22%7D)

## Run the demo

Use Node.js 24 or Node.js 22.18 and later in the 22.x line.

```sh
cp .env.example .env.local
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Submit a booking, mark it paid from the owner dashboard, and switch to the member area. Use the floating demo menu to simulate entry and exit punches or reset the local data. Demo state lives in the browser and requires no Supabase project or BioNotifier account.

## Device prerequisites

- A compatible eSSL, ZKTeco, or Matrix COSEC biometric terminal. Add it to BioNotifier and follow the connection settings for its model.
- Stable power and internet access at the terminal. Use a wired network if available and keep the device online so it can sync and deliver punches. The supported direct cloud setup works without a public static IP, an always-on computer, or local bridge software.
- For flap barrier automation, use a compatible reader and barrier controller. For bidirectional entry and exit tracking, connect the directional inputs and test both directions at the venue.

[BioNotifier flap barrier guide](https://bionotifier.in/blog/essl-flap-barrier-biometric-terminals) · [Matrix COSEC connection guide](https://bionotifier.in/docs/matrix)

## Set up a live venue

1. Create a dedicated Supabase project and apply the SQL migrations in `supabase/migrations/` in order. The schema protects member data with RLS and stores photos in a private bucket. The Realtime publication includes the aggregate occupancy count and dashboard changes.
2. Set `NEXT_PUBLIC_DEMO_MODE=false`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` before building. Keep the Supabase secret key and all webhook and BioNotifier credentials on the server.
3. Configure Supabase Auth email sign-in, including the site URL and allowed `/auth/callback` URLs. Create your owner's Auth account and add its user ID to `public.profiles` with `role = 'owner'`, `full_name`, and `phone`. Members sign in with their booking email to claim requests. Add a bookable slot under **Owner → Slots**.
4. Register the eSSL terminal in [BioNotifier](https://bionotifier.in/docs). Use a device-manage API key for `BIONOTIFIER_API_KEY`, and copy the registered device ID to `BIONOTIFIER_DEVICE_ID`. Reserve PINs **800000–899999** for this venue on the device before enabling enrollment. Use a terminal that supports AI face-photo enrollment. A workspace with existing users should use a separate device or reserve a collision-free range in the migration.
5. In BioNotifier, configure a signed punch webhook at `https://<app-host>/api/webhooks/bionotifier` and set the same secret in `BIONOTIFIER_WEBHOOK_SECRET`. Run **Owner → Devices → Test webhook** and check delivery in BioNotifier. For dedicated flap-barrier readers, set `BIONOTIFIER_ENTRY_DEVICE_IDS` and `BIONOTIFIER_EXIT_DEVICE_IDS` to their comma-separated device IDs. The reader’s assigned direction then takes precedence over its punch code. For readers that report both directions, include them in `BIONOTIFIER_PUNCH_DEVICE_IDS` and verify that they send recognizable entry and exit codes. Unknown codes count only when the reader has an explicit direction.
6. For unattended enrollment, configure a scheduler to send `GET /api/devices/sync` every minute with `Authorization: Bearer <CRON_SECRET>`. The same queue can be advanced with **Sync pending devices**. Device user creation and photo delivery go through the public BioNotifier API. Set the user’s expiry separately as described below. A face punch from the configured terminal confirms sync.
7. Set the optional Upstash Redis environment variables for per-IP and per-phone booking limits across instances. In-memory limits cover local development.

[BioNotifier API reference](https://bionotifier.in/openapi.json) · [Supabase Next.js Auth setup](https://supabase.com/docs/guides/auth/server-side/nextjs)

### Booking retries

If a booking confirmation is interrupted, keep the page open and submit the unchanged form again. The retry returns the existing booking when the first request reached the database. API callers can do the same by sending the same UUID in the `Idempotency-Key` header with identical booking details and photo bytes. Use a new key when submitting different details.

### Enrollment photos

Use a clear, front-facing JPEG, PNG, or WebP image at least 160 × 160 pixels and up to 2 MiB. BioNotifier checks that the photo contains a face before queueing it. If BioNotifier rejects it, the booking shows a failed sync for the owner to review or handle in person.

### User validity and expiration

Use the device’s native validity or expiration rule wherever the terminal supports it. The membership end date appears under **Owner → Bookings → Memberships**. Set the terminal’s clock and time zone, apply the expiry to the user, and update it when the membership renews.

- **eSSL and ZKTeco (ADMS).** Open the member’s row menu and choose **Terminal expiry** to copy the PIN and expiry in the terminal’s local time. Set `NEXT_PUBLIC_VENUE_TIME_ZONE` to the venue’s IANA time zone, such as `Asia/Kolkata`, to prefill the time zone. Apply the expiry on the terminal or through a qualified BioNotifier operator workflow. The per-user **Enable expiration** setting is optional on supported modern eSSL firmware. Enable it if your model and firmware require it. Verify the saved validity and test the cutoff on the device.
- **Matrix COSEC.** Open **Devices → Add device**, select **Matrix COSEC**, and use the terminal’s LAN MAC address. Save the generated connection credentials when displayed and enter them in the terminal’s third-party server settings. For an enrolled user, open the device row menu and select **Set user expiry**. Enter their terminal user ID and calendar expiry date, then use **Check result** to confirm the terminal’s response. Verify the actual cutoff on your terminal if memberships expire at a specific hour.

If your eSSL model lacks native user expiration, BioNotifier supports scheduled blocking and unblocking as a fallback. Configure it in BioNotifier if you need it and verify the rule on the terminal. Review any existing timers when moving to native validity.

[BioNotifier user expiration](https://bionotifier.in/docs/expiration) · [Matrix commands](https://bionotifier.in/docs/matrix/commands)

### Payments

Use **Mark paid & enroll** for a cash or UPI payment you have verified. A payment integration can send normalized confirmation events to `POST /api/webhooks/payments`. Set `PAYMENTS_WEBHOOK_SECRET` and sign the unmodified request body with HMAC-SHA256 over `<unix-timestamp>.<raw-body>`, using hexadecimal encoding. Send the timestamp and signature in `X-Payment-Timestamp` and `X-Payment-Signature`. Sign retries with a fresh timestamp.

```json
{
  "paymentId": "<payments.id UUID>",
  "bookingId": "<bookings.id UUID>",
  "providerRef": "<provider transaction ID>",
  "status": "paid"
}
```

Members can open or download a receipt from **Payments** once a payment is recorded. Receipts show the confirmation time when it is available.

Your payment bridge verifies the provider's event and checks the amount and currency against the app's payment row before forwarding. Auto-approval requires a paid booking, an auto-approve slot, and a verified member account. Once the webhook approves a booking with a face photo, it can start enrollment after acknowledging the payment. The scheduled sync continues enrollment and picks up paid bookings approved when a member claims them. Hosted checkout depends on your payment provider.

### Terminal verification

Test the flow with your configured device before using the starter for access control. Book with a test member, record payment, confirm face enrollment, set native expiry, and check that an entry and exit update occupancy. Confirm the terminal denies access after expiry and accepts a valid renewal. Use BioNotifier to review device failures and restore access after a previously scheduled block has started. The QR preview is labeled **Pending (later)** until barrier QR verification is installed.

### Release checks

- Verified build, lint, and unit tests, plus owner, member, and booking flows in Chromium at mobile and desktop viewport sizes.
- Verified capacity, payment confirmation, booking claims, RLS, renewal, punch deduplication, and occupancy in a local Postgres runtime.
- Applied the migrations through Supabase MCP and verified hosted capacity, payment confirmation, punch deduplication and occupancy in a rolled-back transaction.
- The physical eSSL test and 60-second hardware recording require a configured venue and terminal.

### Database smoke test

Run [the workflow check](tests/live-workflows.sql) in the SQL Editor of a migrated staging Supabase project, or run it as the database owner from the repository root:

```sh
psql "$SPACE_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f tests/live-workflows.sql
```

The check uses synthetic accounts and rolls back its fixtures. It verifies booking replays, capacity limits, payment retries and confirmation times, booking claims, renewal, row-level security, and how face punches affect device sync and occupancy.

### Development

```sh
npm run lint
npm test
NEXT_PUBLIC_DEMO_MODE=true npm run build
npm run test:demo
```

GitHub Actions runs these checks on Node.js 22 and 24. The production smoke test opens the booking, owner, and member views and checks that live booking and device sync endpoints stay disabled in the demo.

The UI uses Mantine components and the shared styles in `DESIGN.md`. Demo and live data enter the UI through `lib/data/`. Project skills in `.agents/skills/` cover BioNotifier, Supabase RLS and venue customization.

The starter code is available under the [MIT License](LICENSE). BioNotifier names and logos are subject to the rights of their owners.
