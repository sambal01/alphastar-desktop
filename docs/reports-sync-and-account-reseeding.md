# Report synchronization and Desktop Account ID display

Local desktop source update, November 18, 2026. No installer build/publication or live clinic writes.

## Generate Reports

The old generator called `loadFirebaseData()` and treated any `false` return as a connection failure. That function also returns `false` when the workspace is busy syncing, saving, or deferring application of data while a field is edited. This produced the generic reconnect error even when a fresh source could be read.

Report generation now uses a separate, authenticated, forced-current `AlphaFirebase.loadClinicData()` read, without applying it to the workspace. It builds/validates aggregate reports from that returned source and timestamps the successful read. Existing session/generation/permission checks, duplicate-action prevention, export validation and quota pauses remain. An actual offline/server/permission failure is still reported, preserving a matching previous snapshot as explicitly previous instead of inventing fresh totals. No data is saved by the report reader.

## Desktop Accounts

The existing Account ID column shows reseeded visible-row labels with the existing prefix (for example ADM-001, DR-002, STF-003). No No. column is added. Filters and removed rows reseed the displayed sequence. Original saved IDs remain in tooltips and Edit account targets; authentication identities, permissions, account records and history links are unchanged.

## Verification

37 report/export/ID unit tests and three targeted account-ordering tests pass. Offline Electron checks cover busy synchronization/focused date controls, genuine failed reads, loading guards, aggregate-only PDF exports, 24 report layouts and six Account ID layouts. Actual synthetic daily/weekly/monthly PDFs were generated. Account/report screenshots were visually inspected under `out/clinic-reports-qa/`. Syntax and scoped diff checks pass.

The broader alphabetical-list suite has three existing failures in retired appointment ordering and removed Patient History action selectors. The same failures were reproduced with the Account ID change removed in memory; no files were reverted and these unrelated flows were not modified.
