# Medical form corrections and form-only exports

SMAPE and MAPE use the updated supplied JPEGs and a shared form-only renderer. Exported PDFs contain the form and entered answers only. Long values and Remarks expand their original table rows; generated metadata, page counters, confidentiality footers and continuation pages are removed.

Each Approval page has one History switch. Its History page has an accurate workspace heading and a switch back to Approval. View & Export allows authorized admin/staff to edit the latest saved record’s vital signs/assessment remarks. Saving creates an audited revision, preserves earlier reviewed snapshots and notifies only the owning patient. Already-reviewed records retain their review status; pending records are never implicitly approved. Earlier frozen versions remain read-only. Stale revisions and revoked accounts cannot save.

Saved mobile vital signs are read-only to patients and protected by both backend copies. Legacy SMPE references display as SMAPE while canonical RTDB keys, notification references and drafts remain compatible.

Current-chat empty states use contained boxes; empty chat history hides its redundant list message. All checks use synthetic records and offline windows, not actual patient submissions or reviews.

Verification: 952 tests passed in the working desktop tree; the isolated release is separately tested with its matching backend submodule. Four form PDFs are rendered and checked for complete answers, correct template fields and no extra text/pages. Approval/history corrections and owner notification routing are exercised for both types. Physical patient push delivery is not tested. Restart desktop/backend after updating; this source release does not include a rebuilt desktop installer.
