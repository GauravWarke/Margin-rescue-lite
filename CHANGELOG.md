# V3 review candidate
- Added optional Workers AI chat with consent, local fallback and deployment configuration. Cloud integration requires live verification.

- In response to the reported navigation problem, Business Tools links directly to Business Overview, Invoice Results, Pricing & Profit and Supplier Comparison. Feedback moved to the bottom. History sits inside results.
- Reviewed bulk imports update sales and stock together. Spreadsheet paste and invoice scanning share the existing review flow.
- The target calculator works before importing an invoice. It shows the price needed beside the gap requested in user feedback.
- Added route-aware chat guidance, follow-up handling and optional browser model support. No Shelled output was supplied.
- Automated checks passed for 60 matching labels, 250 invoice scenarios, import arithmetic, route selection, target pricing, the optional counter and browser flows at 320, 375, 430, 768, 1024, 1280, 1440 and 1920 pixels. The synthetic scan test passed in the local browser. Model quality, physical devices, real POS feeds, independent hosting and user acceptance remain unverified.
