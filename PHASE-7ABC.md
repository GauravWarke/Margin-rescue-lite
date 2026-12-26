# Margin Rescue preview

## 7A · Workflow audit

| Task | Decision |
| --- | --- |
| Start a business | Retain the empty or sample choice. Move industry selection ahead of it and reuse the same profile definitions in the shift. |
| Enter supplier details | Use saved, non-sample monitor records for suggestions on both bill and comparison forms. Require a venue match for suppliers. No second address book. |
| Venue defaults | Apply to blank bill headers and new comparisons. Keep entered bill details and previous records intact. |
| Manage shifts | Business Overview owns the active type and backup controls. Settings links there and displays the type. |
| Check results | Keep the existing directory and contextual result access. Avoid adding another dashboard. |
| Consumer tools | Keep Compare, Budget, Rewards and Shortlist separate from business records. |

## 7B · Brand

The footer identifies free Lite and the separate Coffee Compare product. Pro, Teams and Partners are proposed options only. No new checkout or entitlements. Existing navigation remains in place.

## 7C · Data boundary

The local directory is a view of existing history. Clearing history removes suggestions. Changing industry switches shift context, not business ownership. Venues with identical names in the same local history share suggestions. Keep unrelated businesses in separate browser profiles until authenticated workspaces exist.

The optional SQL migration is for a fresh Supabase test environment only. No background upload, live database connection, historical import or file storage is introduced. Shift backup indices retain their original order. The proposed database holds confirmed data only. A case status cannot establish recovered money.

Before enabling sync, add a reviewed import with stable IDs, duplicate checks, transaction and reversal history, data deletion, tests for every table and authenticated API controls. Verify access with real test accounts in staging. Roll back an isolated migration trial by discarding the test database. Do not run on production.

## Follow-up · Reviewed history import

Settings → Cost monitor storage → Restore backup opens a local review. A merge adds only new records. A changed ID or matching invoice reference with different contents blocks merging the entire file. Identical records are skipped. The separate replace action discards all venues after confirmation. Export first. An empty file cannot erase history.

Run npm test and npm run build. To check row policies, install @electric-sql/pglite in an isolated development copy and run node tests/workspace-access.mjs. This uses simulated auth roles and a disposable in-memory database. Live sync and authenticated staging tests remain outstanding.
