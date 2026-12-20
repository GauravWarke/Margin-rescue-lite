# Purchase history and impact preview

## Test with two synthetic purchases

1. Open **Enter one purchase**. Enter your test venue, supplier, GST basis, date and reference. Use Coffee, grade Dark, one 1,000 g bag costing A$34, one bag bought and a A$34 bill total. Review and confirm.
2. Record a second purchase with a later date and a different bill reference. Keep the same venue, supplier, product and grade. Change the weight to 900 g. Check the proposed match and pack change before confirming.
3. Open **Business Overview → Purchase impact**. The new order costs A$3.40 more than 900 g at the old rate. The first bill has no earlier price and is excluded.
4. Open the serving calculator. Enter 18 g, A$1 other variable costs, A$5 selling price, 1,000 servings per week and a 60% target. The increase is 6.8 cents per serving, or A$68 per week at this volume. The margin falls from 67.76% to 66.4%. The target price is A$4.20.
5. Check the source rows, download the evidence CSV or print to PDF. These files contain business information. Store them privately.
6. In the cost monitor open price history, expand an item and choose **Check history or correct values**. Check the invoice total again when changing the latest purchase. Weekly use is in kg, L or individual items. Review the previous values and change reason after saving.

## Reading reports

- Invoice Results covers the open comparison. Business Overview covers saved real purchases by venue and GST basis. Example data stays separate. The sample comparison has weekly estimates but no invented pack orders.
- Use the optional grade field consistently. Product codes or confirmed names connect prices within a supplier. Different grades are separate. Changes in pack size remain visible in the source rows. Verify all substitutes.
- Additional purchase cost equals packs bought times the difference between current pack price and the same volume at the earlier rate. Line differences are rounded to cents. Decreases are shown separately. This measures changes against the preceding comparison, not cumulative exposure versus the first price.
- Dates filter current bills inclusively. Earlier prices may predate the selected period. Forecasts count the most recent comparable usage per product in the selected period once. They include increases only. Per-serving scenarios are temporary and separate from the purchase report.
- The report excludes freight and bill discounts. It does not prove recoverable loss. Entries without a previous price, a reliable match or a confirmed order quantity do not contribute to the purchasing total. Legacy records may lack references or quantities.
- Only the latest single-purchase bill without linked actions on the edited line can be repriced. Saved two-invoice comparisons allow weekly usage edits only. Edits retain previous values and a reason. The local backup is editable and is not an independently verified audit trail.
- Browser history remains opt-in. Preview and production have separate storage. No invoice files are saved by this feature.

## Checks

Run npm test and npm run build. With Python Playwright and Chromium available, run tests/history.py, tests/impact.py and tests/navigation.py. Set CHROMIUM to the browser executable if necessary.
