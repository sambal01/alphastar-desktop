# SMAPE and MAPE

Medical Records contains Patient Records, SMAPE Approval and MAPE Approval. History is nested inside each corresponding approval section, with separate date filters and type-scoped Excel/PDF exports. Patients see SMAPE then MAPE in the mobile app.

MAPE uses company/occupation and emergency-contact fields instead of SMAPE school and guardian fields. Both use the same medical-history answers, vital-sign correction, review, immutable completed versions, patient notices, resubmission and approved PDF flow. Each uses its matching supplied JPEG at the original aspect ratio.

Legacy SMPE records and IDs remain intact and display as SMAPE. Missing examinationType is treated as legacy SMAPE; new records save smape or mape. The backend rejects cross-type edits and retains owner/version/role checks. Internal smpe API/module names remain compatible.

The matching desktop backend submodule is 6e29156. Restart the desktop backend and app after updating so the running process loads the new modules. No database migration, Firebase rule change or patient data rewrite is required.

Validation: 950 tests in the existing working tree; 898 tests against the isolated feature-only source and matching backend. Synthetic offline Electron checks cover approvals, nested histories, type-specific fields, vital corrections, stale versions, read-only history and export gates. Both mobile and desktop PDFs were rendered and checked. No live patient records were created, no clinical approval was performed, and no installer with local configuration/secrets was produced.

Current form checks: node test/run-examinations-electron.cjs. If the mobile repository is not adjacent, set ALPHASTAR_MOBILE_ROOT to its absolute path for the shared mobile PDF checks.
