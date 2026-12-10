# Desktop deletion refresh

Successful Firebase reads are authoritative. Realtime Database and Firestore audit-log snapshots are cached separately and replace only their own source. The displayed union deduplicates mirror IDs; deleted source documents must not be merged back from the saved display cache.

Late Firestore callbacks are ignored after logout, account switch, listener stop or replacement. Account changes clear both source caches. Network failures do not pretend to be an empty server response or erase offline data.

When a complete successful live snapshot has no patients and no medical forms, old unlinked local patient rows are removed from the visible directory and kept in the existing account-local recovery archive. Unsaved form inputs remain in the separate form-draft store. Partial or nonempty snapshots preserve existing legacy-linking behavior.

Staff-linked UIDs are not mapped into the patient/account directory solely because an older `users` row is mislabeled as patient. Staff identity, permissions, inventory and settings are not modified by this display mapping.

Run `node --test test/desktop-deleted-data-refresh.test.js` for the deletion/source-order/account-isolation regressions. No live writes or whole-storage clears are used by these tests. An already running desktop must reload the updated JavaScript once.

## Live sync blocker repaired

The live rules were missing `supplies` and `supplyStockTransactions`. Both denied reads rejected the desktop's complete `Promise.all` refresh, leaving otherwise deleted patient/form/log data in its offline cache. A successful Admin SDK read alone did not reproduce this, because unrestricted Admin SDK reads bypass client rules.

The repair adds only those two read-only collection rules. It combines the existing deployed inventory authentication/MFA guard with the source supply rule's active admin/staff check. Direct client writes stay denied. All other deployed rules are preserved, including unrelated changes not present in the desktop rules file.

`node backend/scripts/repair-supply-read-rules.js` is a read-only, fingerprinted plan. `--apply --fingerprint=<reviewed fingerprint>` backs up the current rules and applies only the reviewed missing nodes; it refuses to overwrite different existing permissions. Backups and receipts are under gitignored `backend/data/supply-read-rules-*`.

Live verification used `databaseAuthVariableOverride` for restricted reads, not a patient/staff sign-in: all 15 collections read by the actual desktop mapper succeeded and the mapper returned zero patients, medical forms and audit logs. Anonymous and patient supply reads were denied. No data or authentication writes were made during the repair. The user's running window must still be checked separately; a hidden synthetic renderer is not evidence of that window's current state.
