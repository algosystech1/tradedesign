# Coaching reservations

The published calendar enters demonstration mode until both Supabase public settings are supplied. Sample dates are generated in India Standard Time and demo details stay in memory. Paid demo sessions deliberately have no quoted fee. A configured backend displays only availability explicitly published by an administrator.

## Enable live booking

1. Apply the foundation migration providing public.is_admin(), followed by supabase/migrations/002_booking.sql. Assign an administrator via the service-side setup described in accounts-setup.md.
2. Set SITE_ORIGIN to the deployed site's origin. Configure SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_ANON_KEY on the Edge Function. Supply RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET for paid sessions. Use the provider's test account for staging.
3. Set RESEND_API_KEY, COACH_FROM_EMAIL (verified domain) and COACH_MEETING_URL. Without email configuration, free booking still returns an on-screen booking reference. The meeting URL is supplied only for confirmed bookings or personal session history. Use separate event-specific meeting links if individual rooms are needed.
4. Deploy with `supabase functions deploy coach-booking --no-verify-jwt`. This permits guest booking and provider callbacks. The function verifies bearer sessions with Supabase Auth and checks is_admin() for privileged operations.
5. Register the same function URL with query parameter `?webhook=1` in Razorpay. Subscribe to payment.captured and refund.processed. Configure auto-capture. The handler verifies signatures on the raw request body and independently checks the captured payment with Razorpay before confirming a paid slot.
6. Set supabaseUrl and supabaseAnonKey in the website's public configuration. Visit the admin schedule and add dates, fees (INR) and buffers. Slots are interpreted as Asia/Kolkata, including holidays/weekends as chosen by the coach.

The database excludes overlaps across all confirmed and held bookings, including buffers. Checkout holds last ten minutes. A captured payment after expiry is flagged for refund review. A refund marked processing requires provider reconciliation if the HTTP request fails after submission. The administrator should check Razorpay before retrying. Email provider delivery, upcoming reminders, external calendar sync and actual payment capture require operational verification. Customer sign-in with a verified matching email is required to claim past guest bookings.

## Validation

Run `node --test tests/booking.test.mjs` for calendar tests. For the database race test, set TEST_BOOKING_ENDPOINT, TEST_SUPABASE_ANON_KEY, TEST_SLOT_A and TEST_SLOT_B to an isolated staging function and two available overlapping free slots. A successful test creates exactly one confirmed staging booking. Test Razorpay success, dismissal, delayed capture, duplicate webhook events and refund processing against a test-mode merchant account before enabling real payments.

Provider references: [Razorpay web integration](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/), [Razorpay webhook validation](https://razorpay.com/docs/webhooks/validate-test/), [Resend email API](https://resend.com/docs/api-reference/emails/send-email).
