# Phase 0 — independent baseline

Run with Node 24 from the project root.

    npm run build
    npm test
    node tests/businesses.mjs /tmp/rescue-new-directory

The last command is optional. Use a new, empty destination outside the repository.
It creates 84 fictional invoice CSVs and controls.json. The build copies only
selected files under src into public. No new dependency, account or service is needed.

## Reproduce the checks

Use the June and July files (INV-106, INV-107) for the same venue and supplier.
Choose the tax basis shown below for both. Map line_total as a total and packs_ordered
as a quantity, confirm the matching product and enter weekly usage. Other months
have changing order sizes at constant rates. All values are estimates in AUD.

|Venue / supplier|GST|Weekly use|Weekly change|Annual change|
|---|---|---:|---:|---:|
|Clay / Roaster|ex|10 kg|+37.78|+1964.44|
|Hill / Mill|free|50 kg|+10|+520|
|River / Dairy|inc|24 L|+12|+624|
|River / Mill|free|20 kg|-4|-208|
|Park / Produce|free|100 kg|-40|-2080|
|North / Dairy|ex|120 L|+12|+624|
|South / Dairy|ex|120 L|0|0|

Clay pays 34 for 900 g instead of 1 kg. Annualise the unrounded change
(34 / 0.9 − 34) × 10 × 52. North and South are two venues of one business
with the same supplier, product and invoice references. History must stay separate.
The seven series produce 77 consecutive comparisons. Each bill isolates one line.
These controls do not establish accuracy on messy multi-page documents.

The existing café demo is a separate regression case. Expect 10 comparisons,
7 rises, 4 quantities, 55.98 per week and 2910.84 per year. At 500 weekly
sales the illustrative recovery is 0.12 per latte rounded up to the cent.

## Findings and limits

- Corrected a floating-point difference at 1.65/L caused by dividing different
  order totals. Exact zero now passes alongside a real 0.01 change across 100,000 units.
- Local Node 24 comparison timing on this branch was 6.93 ms median and
  26.61 ms at the 95th percentile over 100 demo comparisons after 10 warmups.
  This excludes rendering, network and external services. Re-measure on target devices.
- Local Chromium navigation checks passed at 320, 390, 768, 1024, 1366 and 1920 px.
  The static server lacks /api/ready. AI tests use a simulated model.
- The 72 monthly operating records are independent controls for later phases.
  The 12% expense is a synthetic assumption, not a payroll rule. Do not add bill
  totals to goods consumed. Monthly figures are not a reconciled general ledger.
- The Hill bill has 14 packs at 37.50 against 32.50 agreed. Current quote logic
  reports 70. Two credits of 20 and 15 and a refund of 5 leave 30 outstanding.
  Only the fixture checks that allocation. The monitor currently records one recovery.
- Optional local history is browser storage without application encryption or
  authenticated tenant isolation. Do not use shared devices for confidential pilot data.
  Test venue separation here checks grouping only. Verify database permissions separately
  before connecting customer accounts.
- The assistant sends questions and page context to the server. Keep invoice details
  out of prompts. Feedback logs contain category, rating and reason. Review retention
  and provider access before the pilot. This review is not a security certification.
- The deploy script targets Wrangler while the public app uses Vercel. Keep the
  current release process separate from local testing. Do not run npm run deploy.

## Next decision

Review the baseline before Phase 1 navigation work. Preserve the public no-login
sample and existing results-to-margins flow. Xero, customer records, billing and
outreach remain out of scope. Real export coverage and demand are unverified.
