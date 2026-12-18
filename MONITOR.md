# Supplier cost monitor

Open Business Tools → Cost monitor. For a first comparison, use two invoices, check the GST basis and confirm each product in Review. Add weekly quantities before saving to include estimates. Save under a consistent venue and supplier name with the newer invoice's date and number.

For later CSV imports, choose that supplier under Upload CSVs. The app uses the latest saved pack for each product, including products missing from the last invoice. Only confirmed matches enter the monitor. Codes and previously confirmed names help suggest matches. Check each variant and pack before confirming. Sample data cannot populate real imports.

## Reading the numbers

- Each saved comparison adds one dated observation per confirmed product. Same-day entries follow save order. The older invoice sets the initial baseline. The rolling averages and lowest price use earlier saved observations. Each purchase has equal weight.
- The latest weekly figure adds increases with usage on the most recent invoice. It excludes decreases and missing quantities. Annual estimates assume 52 identical weeks. These figures do not measure realised savings.
- Open a product to set an agreed price per kg, litre or item. It carries forward until replaced. Review the document and terms before asking a supplier for a correction. Drafts are editable and never sent automatically.
- Mark Action taken, then record an actual credit or price correction with its document reference. Use one recovery per finding and one per supplier document. Verification is by the operator. There is no bank or accounting reconciliation.
- For a disputed entry, retain the source documents. The backup is editable and is not an audit certificate.

## Privacy and limits

The monitor works on demand in one browser. Refresh clears unsaved history. Remember on this device stores unencrypted records in this browser profile. Anyone using it can see them. Use a private device, protect exported JSON and only restore trusted backups. Restore replaces the monitor. Delete all history removes the monitor copy. Refresh to clear loaded comparisons. Downloaded files are separate.

The monitor accepts up to 500 comparisons, 10,000 lines in total and 4 million JSON characters, subject to browser limits. A saved baseline can contain up to 300 products. Use two files for larger histories.

No automatic inbox access, live accounting feeds, team accounts, shared benchmarks or background monitoring are included. Run npm test for the model and calculation checks.
