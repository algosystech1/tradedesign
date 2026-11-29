# TradeDesign

TradeDesign offers options strategy modelling, CSV-based historical replay, trading psychology education and a coaching workspace.

## Run locally

Use Node.js 20.9 or newer. Run `npm start` to serve the static studio at http://127.0.0.1:4173. Run `npm test` to check the quantitative engine, demo accounts, calendar and payment signature handling.

Sites serves `dist/` using `.openai/hosting.json`. For the Next.js and Vercel workflow, see [Next.js setup](next-setup.md).

## Connect production services

- [Accounts, private records and administrator access](accounts-setup.md) covers Supabase migrations, authentication, account management and ownership isolation. Apply all migrations in numeric order.
- [Booking, payments and email](booking-setup.md) covers Supabase Edge Functions, Razorpay, Resend, meeting links and staging validation. Deploy the enquiries function for the public contact form.
- For Sites, set public client options in `dist/config.js`. For Next.js, use the public variables in `.env.example`. Keep service credentials in your provider's server-side secret store.
- Set a licensed quote feed URL to return `{ "quotes": [...] }` with `id`, numeric `value`, `change`, `percent`, ISO `timestamp`, `marketStatus` and boolean `delayed` per row. Supported IDs are NIFTY, BANKNIFTY, SENSEX, INDIAVIX, DJI, SPX, IXIC, FTSE and N225. The feed must allow requests from the deployed origin.
- Use the photo URL only after supplying a real coach photograph. Configure contact details and published booking terms before accepting enquiries or payments.

## Demo and historical data

With the checked-in configuration, the workspace is temporary, the calendar uses sample availability and there are no live reservations, sign-ins, payments or quotes. For a historical replay, supply observed option quotes using the CSV template. Results depend on the source coverage and execution assumptions. The replay stores a configuration and summary, and exports trade-level data as CSV. It does not infer missing quotes or substitute simulated trades.

The booking race test requires isolated staging slots. Run the database isolation test against a disposable Supabase database. Verify email, test-mode payments, account recovery and admin operations against staging before enabling production services.
