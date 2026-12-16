# Margin Rescue Lite V3

[Public demo](https://margin-rescue-lite.vercel.app/) · Free, no account required.

## Quick check

Choose Try an example. Open Review and expand the espresso beans. The pack stays at $34 but shrinks from 1 kg to 900 g. The new rate is $37.78/kg. At 5 kg per week the estimated extra cost is $18.89/week. At 10 kg it is $37.78/week. Open Actions to review a $30.60 target for the smaller pack, edit the message and download the report. The app does not send the message.

## Using your own records

- Business Tools → Upload CSVs. Check column mappings, prices, quantities, units and GST. Review uncertain matches before relying on totals. Enter by hand works for one product. Photo recognition handles individual English pack lines and needs verification.
- Invoice Results → Pricing & Profit estimates the impact of changed prices. Purchasing covers orders, delivery fees, agreed prices and credits. Estimates are not realised savings.
- Business Overview → Start empty before real use. Set up stock and recipes, then review imported sales or record sales and waste. There is no live till connection. Save a backup before reloading. Keep exports private.

## Build and verify

Use Node 22+ and Python 3. Run npm test, then run bash verify.sh from src in a disposable checkout (it generates additional bundles). Run npm run build from the repository root. The public directory is generated and replaced each time. Serve public locally with python -m http.server 8080 --directory public for local features. To run browser checks, copy src/tests/viewport.html and src/tests/scan.html next to index.html in a disposable local build only. Serve over localhost and open both test pages. Check for eight passing widths, the OCR PASS marker and no uncaught browser errors. Rebuild before deploying.

## Vercel

Use the repository root, npm run build, public and the api functions. Configure GEMINI_API_KEY as a sensitive server environment variable. GEMINI_MODEL is optional. Redeploy after changing settings. Check /api/ready for configuration, then test a real non-sensitive question via AI settings and confirm the Gemini timing. Test the actual Shipmas frame and signed-out site before release. The historical Cloudflare and Nebius code is not the Vercel production guide. Do not use the legacy npm deploy script for Vercel.

Invoices stay in the tab. Enabling Gemini sends up to four eligible recent questions and the page name to Google via Vercel. Never type private details into chat. The guide cannot modify records. Its counters are per server instance, not a project-wide spending cap. Set provider quotas separately. The app works without cloud AI. If a release fails, restore the last working deployment in Vercel and retest.
