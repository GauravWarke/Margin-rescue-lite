# Owner and billing preview

This branch is a test build. Public tools remain local and free. The account screen uses one verified account per business. Each owner can manage all their own venues. It does not implement staff invitations, delegated access or shared venues. There is no automatic upload or raw invoice bucket.

## Test credits locally

Open Recovery, select a saved supplier in Price history and expand a compared product. Record the agreed amount, due date, evidence reference and recorder. Open Credits to review the outstanding amount, overdue count and supplier follow-up draft. No email is sent. The name is self-reported. For a split use the CSV template in Credits. Example for two existing claims in the same venue and GST group:

    supplier,venue,gst,statement_line,credit_aud,case_ref,allocate_aud
    Local,A,ex,ST-1,90,Confirm1,60
    Local,A,ex,ST-1,90,Confirm2,30

Use a stable, unique statement line reference and the full value on each row. Review before confirming. A duplicate case/line pair rejects the batch. Reverse a mistaken posting from its case. A reversal preserves the used reference. Use a new documented adjustment reference to correct it.

## Preview configuration

1. Use a dedicated test Supabase project. Apply db/owner.sql once in the SQL editor. Keep email confirmation enabled. Create two confirmed synthetic email/password users through Auth. Disable public signup if testing by invitation. Set Auth throttles.
2. Set preview-only SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY in Vercel. The server verifies a user token and scopes every backup operation by owner. No service key belongs in browser code. Backup JSON lives in private Postgres rows. Local sign-out discards the in-memory token. It does not revoke an issued token or erase local records. Use separate browser profiles and short JWT expiry.
3. Create a Stripe test recurring price and configure the test billing portal to allow cancellations. Set STRIPE_SECRET_KEY (sk_test_ only), STRIPE_PRICE_ID and APP_ORIGIN (exact preview origin without trailing slash). Do not enable live billing. First subscription uses a proposed 14-day trial. Stripe Checkout shows the test price before confirmation.
4. Register the HTTPS /api/stripe-event endpoint for checkout.session.completed and customer.subscription.created, updated and deleted in test mode. Provide STRIPE_WEBHOOK_SECRET. Ensure Stripe can reach that endpoint without exposing other protected routes. Redeploy. Event IDs are deduplicated in Postgres. Events never grant access. The server checks current Stripe status and price before every backup write.
5. Open Settings → Private venue backups. Sign in, complete test Checkout, return and sign in again. Save synthetic history. Use a separate browser profile for the second owner with the same venue name. Confirm neither user can list, read, export, update or delete the other's data via API or Supabase authenticated role. Verify anonymous reads fail. Check stale concurrent saves fail. Cancel in portal and verify after expiry that uploads fail but downloads and deletion remain available. Redeliver a signed Stripe event twice and check one event row. Verify altered payloads fail. Confirm private history never appears in public examples.
6. Run npm test, npm run build, then run tests/navigation.py, tests/history.py and tests/impact.py with Python Playwright and CHROMIUM set to the browser executable. The automated account tests mock providers. Live staging checks above remain mandatory before production.

## Limits

Backup is opt-in per venue, one current copy, up to 1.5 million JSON characters. Export local data before restoring a venue backup because restore replaces the whole local dataset. A saved backup includes selected purchase fields, history and case references. Local deletion and cloud deletion are independent. Test with synthetic data only. Establish retention, account removal, audit controls, production rate limits and owner support before onboarding real businesses.
