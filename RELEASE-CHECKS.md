# Margin Rescue release checks

The preview is for synthetic records. Free local tools work independently. Production accounts default to off.

## Local workflows

- Purchases accepts one Xero-style AUD bill per file. Include ContactName, InvoiceNumber, InvoiceDate (DD/MM/YYYY or ISO), Description, Quantity, UnitAmount and TaxType. Use one GST treatment and whole packs. Review pack sizes, currency, tax and total before saving. No accounting write-back.
- Business Overview accepts POS net sales by recipe. Use Item, Items Sold, Net Sales. Use AUD excluding GST, one row per product, and whole quantities with a uniform price. Handle returns and split prices separately.
- Cost monitor lists 7, 14 or 30 day reviews for saved non-example purchases. The review period lasts for this tab. No background delivery.

## Staging

1. Use a separate Supabase staging project. Apply db/owner.sql once then db/viewers.sql. The separate db/workspaces.sql model is experimental and unused by these manual backup operations.
2. Configure SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, APP_ORIGIN (exact preview HTTPS origin), STRIPE_SECRET_KEY (test), STRIPE_PRICE_ID and STRIPE_WEBHOOK_SECRET on the server. Configure Stripe checkout, customer portal and the signed webhook at /api/stripe-event. Use two verified test accounts.
3. Test trial checkout, a save per venue, concurrent edits and stale deletion. Pull via Review cloud changes. Add new records, then save back explicitly. Review conflicting versions manually and export both copies before replacement. No automatic sync.
4. Share a saved venue with the other account ID. Check counts only. Revoke and request the summary again. Verify cancellation removes cloud writes while allowing download. Test account sign-out and deletion. Sign-out does not clear local monitor records.
5. Run npm test, npm run build, tests/navigation.py with Playwright and tests/workspace-access.mjs with PGlite in a disposable copy. Local tests do not certify provider configuration.

## Commercial release

Before enabling, validate payment and cancellation with Stripe test mode, review privacy and retention disclosures, provide account provisioning and removal, review pricing and trial terms, configure rate limiting and backups, and verify webhook delivery. A production deployment requires isolated live credentials, an active recurring AUD price, correct APP_ORIGIN and MR_COMMERCIAL=enabled at build and runtime. Keep the flag unset until approved. Remove it and redeploy to disable accounts. Disabling access does not cancel subscriptions.

## Read-only provider pilot

This is one authorised business per deployment. Set MR_CONNECTION_OWNER to its verified Supabase user UUID. Only that account can fetch a record. Use separate staging credentials and synthetic records. Keep all secrets in server environment variables. Never expose access tokens to client code or logs.

- Xero uses XERO_TENANT_ID and XERO_ACCESS_TOKEN with read access to bills. Enter the invoice UUID under Business settings. Only authorised or paid AUD supplier bills with a consistent tax type and simple pack prices are supported. Enter the pack details and reconcile the total before saving. Renew the token outside the app when it expires.
- Square uses SQUARE_LOCATION_ID and SQUARE_ACCESS_TOKEN with order read access. Preview uses Square Sandbox. Production uses the live Square endpoint only with the commercial release enabled. Enter a completed order ID. Only simple, undiscounted AUD sales without returns or modifiers are supported. Check the recipe names and preview the tab-separated output before importing.
- No unattended polling, OAuth onboarding, token renewal, provider write-back or full accounting reconciliation. Before opening access to other owners, add separately authorised connections per business. Remove tokens and revoke at the provider to disconnect.
