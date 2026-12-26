# Margin Rescue • Design and release review

Every phase that changes a screen includes its visual implementation, motion behaviour, mobile review and a working preview link. For engine-only work, supply before/after evidence from fixtures and identify which release will expose it. Keep financial calculations independent of animation timing.

| Phase | User experience | Acceptance check |
|---|---|---|
| 8A · Evidence | Keep evidence, exclusions and GST scope available to the interface. | Reversing records cannot change money. No synthetic earlier price. |
| 8B · Pro | A copper-lit roastery opens into a venue forecast. Use a short camera move on entry. Weekly bars distinguish increases, decreases and net. Open an item to resolve evidence or model that single price. | Scope and example status remain visible. Changing periods updates immediately. A manual scenario leaves venue totals alone. |
| 8C · Recovery | Place a dated claim timeline next to supporting lines. Animate posting and reversal only after confirmation. | Separate verified allocations, reversals, legacy credits and corrections. Keep original evidence accessible. |
| 8D · Release | Compare stills and interaction recordings for empty, sample, real, review and error states. | Check keyboard focus, reduced motion, mobile Safari, desktop Chromium, print and return navigation. Publish a preview before production. |
| 9A · Scenarios | Compare a current recipe and a proposed change side by side. On phones stack them with the difference visible. Update dose and basket graphics as inputs change. | Indicate units, GST and assumptions. Preserve the original estimate and keep unconfirmed figures out of totals. |
| 9B · Actions | Carry the selected supplier, venue and evidence into the editable draft or recipe. Return to the same item. | Show the draft before sharing. Never imply a message was sent or savings were realised. |
| 9C · Optional retention | Only after pilot demand, show saved date, scope, expiry and clear controls. | Explicit consent, accurate deletion and stale-evidence checks. |
 
## Product identities

- Lite keeps its direct example and invoice entry. Coffee Compare keeps its separate drink selector.
- Pro uses photography for the welcome scene and precise type for the numbers. Keep charts labelled in text.
- Teams uses venue diagrams and short task movements. Provide a keyboard status control alongside dragging.
- Partners uses editorial photography, chapter navigation and deliberate page transitions. Keep the printed report free of controls and decorative movement.

## Preview controls

Use PRO_STUDIO=1 npm run build for local review. Vercel previews opt in automatically. Use ?studio=1#pro to inspect the new dashboard or ?studio=0#pro to compare the previous view. Production defaults to the previous view.

Run npm test, then tests/suite.py and tests/studio.py with Playwright. Inspect 320, 390, 768 and 1440 pixels. Test long supplier names, fees, zero totals and mixed taxes. Do not replay a full entrance during edits. Support reduced motion, readable contrast, visible focus and immediate access to the next action. Record any untested devices before release.
