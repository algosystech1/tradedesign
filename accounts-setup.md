# Accounts and private learning workspace

Apply the migrations in numeric order to a Supabase project. Deploy the `account` Edge Function. Use the project's HTTPS URL and public anon key in `window.TD_CONFIG.supabaseUrl` and `supabaseAnonKey`. The browser loads version 2.49.8 of the Supabase client from esm.sh only when both values exist. Keep service-role credentials exclusively in the Edge Function environment.

In Supabase Auth, enable email/password and confirmation, configure a sending domain and add the exact deployed origin and callback paths with `?account=1` and `?recover=1` to the redirect allowlist. Enable Google in Auth and configure the OAuth client in Google Cloud. Test confirmation and recovery against that origin in the same browser as the initial request. The client uses PKCE.

Grant an administrator role from the SQL console by inserting the verified user's auth UUID in `public.admin_users(user_id)`. The profile editor cannot change this table. By default, only owners can view learning records. Owners can grant and revoke read access to individual strategies and journals for staff. Staff cannot change those records through user-facing API permissions.

Run `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f tests/accounts-isolation.sql` on a disposable migrated Supabase database. The rollback test checks cross-user read, update, delete, owner spoofing and privilege elevation. The test requires real PostgreSQL with Supabase's auth roles and functions.

The demo dashboard holds its records only in the current page's memory. Refreshing or exiting the demo discards them. Production dashboard records and profile settings use Supabase. Dashboard JSON export includes the profile and saved learning records. Account removal requires typed confirmation and a verified session. Scheduling and payment retention follow the booking schema. No production credentials were available for OAuth, email delivery, database migrations or integration tests during implementation.

